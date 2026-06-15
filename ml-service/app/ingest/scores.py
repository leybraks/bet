"""Ingesta de resultados (marcadores finales) desde The Odds API.

Endpoint: GET /v4/sports/{sport}/scores?daysFrom=N
Marca los partidos terminados con su marcador y actualiza el Elo de los equipos
con el resultado real (el modelo "aprende"). Idempotente: solo procesa eventos
que aún no estaban en estado 'finished'.
"""
from __future__ import annotations

import json

import httpx
from sqlalchemy import select, update

from app.config import get_settings
from app.db import get_engine, reflect_table
from app.ingest.the_odds_api import BASE_URL, DEFAULT_SPORTS
from app.models import elo


def fetch_scores(sport_key: str, days_from: int = 3) -> list[dict]:
    settings = get_settings()
    if not settings.the_odds_api_key:
        raise RuntimeError("THE_ODDS_API_KEY no configurada")
    resp = httpx.get(
        f"{BASE_URL}/sports/{sport_key}/scores",
        params={"apiKey": settings.the_odds_api_key, "daysFrom": days_from},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


def _score_for(scores: list[dict] | None, team: str) -> int | None:
    if not scores:
        return None
    for s in scores:
        if s.get("name") == team:
            try:
                return int(s["score"])
            except (TypeError, ValueError):
                return None
    return None


def ingest_all_scores(days_from: int = 3) -> dict:
    events = reflect_table("events")
    teams = reflect_table("teams")
    results: dict[str, int] = {}

    with get_engine().begin() as conn:
        for sport_key in DEFAULT_SPORTS:
            try:
                payload = fetch_scores(sport_key, days_from)
            except Exception as exc:  # noqa: BLE001
                print(f"[scores] {sport_key} falló: {exc}")
                results[sport_key] = -1
                continue

            updated = 0
            for game in payload:
                if not game.get("completed"):
                    continue

                row = conn.execute(
                    select(events.c.id, events.c.home_team_id, events.c.away_team_id, events.c.status)
                    .where(events.c.external_id == game["id"])
                ).first()
                if row is None or row.status == "finished":
                    continue  # no es nuestro o ya procesado (idempotencia)

                home_goals = _score_for(game.get("scores"), game["home_team"])
                away_goals = _score_for(game.get("scores"), game["away_team"])
                if home_goals is None or away_goals is None:
                    continue

                winner = "home" if home_goals > away_goals else "away" if away_goals > home_goals else "draw"
                conn.execute(update(events).where(events.c.id == row.id).values(
                    status="finished",
                    result=json.dumps({"home_score": home_goals, "away_score": away_goals, "winner": winner}),
                ))

                # El modelo aprende: actualiza Elo con el resultado real
                home_elo = conn.execute(select(teams.c.elo).where(teams.c.id == row.home_team_id)).scalar_one()
                away_elo = conn.execute(select(teams.c.elo).where(teams.c.id == row.away_team_id)).scalar_one()
                new_home, new_away = elo.update_ratings(float(home_elo), float(away_elo), home_goals, away_goals)
                conn.execute(update(teams).where(teams.c.id == row.home_team_id).values(elo=int(new_home)))
                conn.execute(update(teams).where(teams.c.id == row.away_team_id).values(elo=int(new_away)))
                updated += 1

            results[sport_key] = updated

    return results


if __name__ == "__main__":
    print(ingest_all_scores())
