"""Pipeline de predicción + detección de valor.

Para cada partido próximo:
  1. Lee los ratings Elo de los equipos y las mejores cuotas por resultado.
  2. Elo -> goles esperados -> Poisson -> probabilidades calibrables.
  3. Escribe una fila en `predictions`.
  4. Calcula edge/confianza/Kelly por resultado y escribe `value_signals`
     (las apuestas con valor y los arbitrajes detectados).
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import and_, func, select
from sqlalchemy.dialects.postgresql import insert

from app import value
from app.db import get_engine, reflect_table
from app.models import elo, poisson

MODEL_VERSION = "elo-poisson-v1"
OUTCOMES = ("home", "draw", "away")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _best_odds(conn, event_id: int) -> dict[str, dict]:
    """Mejor precio (máximo) por resultado h2h, con la casa que lo ofrece."""
    odds = reflect_table("odds")
    rows = conn.execute(
        select(odds.c.outcome, odds.c.price, odds.c.bookmaker_id)
        .where(and_(odds.c.event_id == event_id, odds.c.market == "h2h"))
        .order_by(odds.c.price.desc())
    ).all()
    best: dict[str, dict] = {}
    for outcome, price, bookmaker_id in rows:
        if outcome not in best:  # ya ordenado desc: el primero es el mejor
            best[outcome] = {"price": float(price), "bookmaker_id": bookmaker_id}
    return best


def _write_prediction(conn, event_id: int, probs: poisson.MatchProbabilities) -> None:
    predictions = reflect_table("predictions")
    payload = {
        "home": probs.home, "draw": probs.draw, "away": probs.away,
        "over_2_5": probs.over_2_5, "under_2_5": probs.under_2_5,
        "btts_yes": probs.btts_yes,
        "dc_1x": probs.dc_1x, "dc_12": probs.dc_12, "dc_x2": probs.dc_x2,
    }
    stmt = insert(predictions).values(
        event_id=event_id, market="h2h", model_version=MODEL_VERSION,
        probabilities=payload,
        expected_home_goals=probs.expected_home_goals,
        expected_away_goals=probs.expected_away_goals,
        generated_at=_now(), created_at=_now(), updated_at=_now(),
    ).on_conflict_do_update(
        index_elements=["event_id", "market", "model_version"],
        set_={
            "probabilities": payload,
            "expected_home_goals": probs.expected_home_goals,
            "expected_away_goals": probs.expected_away_goals,
            "generated_at": _now(), "updated_at": _now(),
        },
    )
    conn.execute(stmt)


def _write_value_signals(conn, event_id: int, probs: poisson.MatchProbabilities,
                         best: dict[str, dict]) -> int:
    value_signals = reflect_table("value_signals")
    # Regenera: borra señales previas de este evento
    conn.execute(value_signals.delete().where(value_signals.c.event_id == event_id))

    model_probs = {"home": probs.home, "draw": probs.draw, "away": probs.away}
    written = 0
    rows = []

    for outcome in OUTCOMES:
        if outcome not in best:
            continue
        price = best[outcome]["price"]
        sig = value.evaluate(outcome, model_probs[outcome], price)
        if not sig.is_value:
            continue  # solo guardamos apuestas con valor (+EV)
        rows.append({
            "event_id": event_id, "bookmaker_id": best[outcome]["bookmaker_id"],
            "market": "h2h", "outcome": outcome,
            "model_prob": round(sig.model_prob, 4), "implied_prob": round(sig.implied_prob, 4),
            "best_price": price, "edge": round(sig.edge, 4),
            "confidence": sig.confidence, "kelly_fraction": round(sig.kelly_fraction, 4),
            "kind": "value", "generated_at": _now(),
            "created_at": _now(), "updated_at": _now(),
        })

    # Arbitraje: si la suma de inversos de las mejores cuotas < 1, hay ganancia segura
    if all(o in best for o in OUTCOMES):
        inv = sum(1.0 / best[o]["price"] for o in OUTCOMES)
        if inv < 1.0:
            rows.append({
                "event_id": event_id, "bookmaker_id": best["home"]["bookmaker_id"],
                "market": "h2h", "outcome": "arb",
                "model_prob": 0, "implied_prob": round(inv, 4),
                "best_price": round((1.0 / inv), 4), "edge": round((1.0 / inv) - 1.0, 4),
                "confidence": "alta", "kelly_fraction": 0,
                "kind": "arb", "generated_at": _now(),
                "created_at": _now(), "updated_at": _now(),
            })

    if rows:
        conn.execute(insert(value_signals), rows)
        written = len(rows)
    return written


def generate() -> dict:
    """Genera predicciones y señales para todos los partidos próximos."""
    events = reflect_table("events")
    teams = reflect_table("teams")
    home_t = teams.alias("home_t")
    away_t = teams.alias("away_t")

    predictions_made = 0
    signals_made = 0

    with get_engine().begin() as conn:
        rows = conn.execute(
            select(
                events.c.id, home_t.c.elo.label("home_elo"), away_t.c.elo.label("away_elo")
            )
            .select_from(
                events.join(home_t, events.c.home_team_id == home_t.c.id)
                      .join(away_t, events.c.away_team_id == away_t.c.id)
            )
            .where(and_(events.c.status == "scheduled", events.c.commence_time >= func.now()))
        ).all()

        for event_id, home_elo, away_elo in rows:
            lam_h, lam_a = elo.expected_goals(float(home_elo), float(away_elo))
            probs = poisson.predict(lam_h, lam_a)
            _write_prediction(conn, event_id, probs)
            best = _best_odds(conn, event_id)
            signals_made += _write_value_signals(conn, event_id, probs, best)
            predictions_made += 1

    return {"predictions": predictions_made, "value_signals": signals_made}


if __name__ == "__main__":
    print(generate())
