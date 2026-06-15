"""Bootstrap de ratings Elo a partir del mercado.

Cuando entran equipos nuevos (sin histórico), sus Elo quedan en el valor neutro
(1500) y el modelo no diferencia. Aquí inicializamos cada Elo con la fuerza
implícita en las cuotas: la probabilidad de victoria que el mercado les asigna.

Es un arranque informado y legítimo; cuando lleguen resultados reales, el Elo se
ajusta con `elo.update_ratings` y deja de depender del mercado.
"""
from __future__ import annotations

import math
from collections import defaultdict

from sqlalchemy import select

from app import value
from app.db import get_engine, reflect_table


def _prob_to_elo(p: float) -> int:
    """Mapea una probabilidad de victoria (~0.15–0.7) a un rating Elo."""
    p = min(max(p, 0.05), 0.95)
    elo = 1500 + 600 * math.log10(p / (1 - p))
    return int(max(1280, min(1750, elo)))


def run() -> dict:
    events = reflect_table("events")
    odds = reflect_table("odds")
    teams = reflect_table("teams")

    # Acumula la probabilidad implícita (sin margen) de victoria por equipo
    win_probs: dict[int, list[float]] = defaultdict(list)

    with get_engine().begin() as conn:
        rows = conn.execute(
            select(events.c.id, events.c.home_team_id, events.c.away_team_id)
            .where(events.c.status == "scheduled")
        ).all()

        for event_id, home_id, away_id in rows:
            price = {}
            for outcome, p in conn.execute(
                select(odds.c.outcome, odds.c.price)
                .where((odds.c.event_id == event_id) & (odds.c.market == "h2h"))
            ).all():
                price[outcome] = max(price.get(outcome, 0), float(p))  # mejor precio

            if not {"home", "draw", "away"} <= price.keys():
                continue

            fair = value.remove_margin([price["home"], price["draw"], price["away"]])
            win_probs[home_id].append(fair[0])  # prob de que gane el local
            win_probs[away_id].append(fair[2])  # prob de que gane el visitante

        updated = 0
        for team_id, probs in win_probs.items():
            avg_p = sum(probs) / len(probs)
            conn.execute(
                teams.update().where(teams.c.id == team_id).values(elo=_prob_to_elo(avg_p))
            )
            updated += 1

    return {"teams_updated": updated}


if __name__ == "__main__":
    print(run())
