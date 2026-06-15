"""Seed de datos de muestra para desarrollo (sin API keys).

Inserta unas ligas, equipos, partidos próximos y cuotas h2h en varias casas,
con cuotas ligeramente distintas entre casas para ejercitar el comparador de
precios y la detección de valor.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import update

from app.db import get_engine, reflect_table
from app.ingest import repository as repo

# Ratings Elo iniciales aproximados (fuerza relativa de cada club)
_ELO = {
    "Manchester City": 1950, "Liverpool": 1880, "Arsenal": 1860, "Chelsea": 1780,
    "Tottenham": 1760, "Manchester United": 1740,
    "Real Madrid": 1940, "Barcelona": 1900, "Atletico Madrid": 1850, "Sevilla": 1700,
}

# (liga_key, liga_nombre, país, [(local, visitante, dias_desde_hoy)])
_FIXTURES = [
    ("soccer_epl", "Premier League", "England", [
        ("Manchester City", "Liverpool", 2),
        ("Arsenal", "Chelsea", 3),
        ("Tottenham", "Manchester United", 4),
    ]),
    ("soccer_spain_la_liga", "La Liga", "Spain", [
        ("Real Madrid", "Barcelona", 2),
        ("Atletico Madrid", "Sevilla", 5),
    ]),
]

# Casas de apuestas de muestra
_BOOKMAKERS = [
    ("bet365", "Bet365", "uk"),
    ("pinnacle", "Pinnacle", "eu"),
    ("williamhill", "William Hill", "uk"),
]

# Cuotas base por partido (home, draw, away) — la "verdad" del mercado
_BASE_ODDS = {
    ("Manchester City", "Liverpool"): (1.85, 3.80, 4.20),
    ("Arsenal", "Chelsea"): (2.10, 3.40, 3.60),
    ("Tottenham", "Manchester United"): (2.50, 3.50, 2.80),
    ("Real Madrid", "Barcelona"): (2.20, 3.50, 3.30),
    ("Atletico Madrid", "Sevilla"): (1.70, 3.60, 5.00),
}

# Pequeñas variaciones por casa para simular diferencias de precio
_BOOKMAKER_FACTORS = {"bet365": 1.00, "pinnacle": 1.04, "williamhill": 0.98}

# Mercados adicionales (mismas cuotas base para todos los partidos en el demo).
# (market, point, [(outcome, precio_base)])
_EXTRA_MARKETS = [
    ("totals", 2.5, [("over", 1.95), ("under", 1.85)]),   # más / menos goles
    ("btts", None, [("yes", 1.80), ("no", 1.95)]),         # ambos marcan
    ("corners", 9.5, [("over", 1.90), ("under", 1.90)]),   # córners
    ("cards", 3.5, [("over", 2.00), ("under", 1.75)]),     # tarjetas
    ("double_chance", None, [("1X", 1.30), ("12", 1.25), ("X2", 1.45)]),  # doble oportunidad
]


def run() -> dict:
    captured_at = datetime.now(timezone.utc)
    today = datetime.now(timezone.utc)
    events_created = 0
    odds_rows = 0

    with get_engine().begin() as conn:
        # Idempotencia: limpia cuotas previas del demo antes de re-sembrar
        conn.execute(reflect_table("odds").delete())

        sport_id = repo.get_or_create_sport(conn, "soccer", "Soccer")
        bookmaker_ids = {
            key: repo.get_or_create_bookmaker(conn, key, name, region)
            for key, name, region in _BOOKMAKERS
        }

        for league_key, league_name, country, fixtures in _FIXTURES:
            league_id = repo.get_or_create_league(conn, sport_id, league_key, league_name, country)

            teams_tbl = reflect_table("teams")
            for home, away, day_offset in fixtures:
                home_id = repo.get_or_create_team(conn, sport_id, home)
                away_id = repo.get_or_create_team(conn, sport_id, away)
                # Sembrar Elo inicial (solo el seed fija ratings; en producción
                # los actualiza el modelo desde resultados)
                for team_id, team_name in ((home_id, home), (away_id, away)):
                    if team_name in _ELO:
                        conn.execute(update(teams_tbl).where(teams_tbl.c.id == team_id)
                                     .values(elo=_ELO[team_name]))
                commence = today + timedelta(days=day_offset)
                external_id = f"seed-{home}-{away}".replace(" ", "_").lower()
                event_id = repo.upsert_event(
                    conn, league_id, external_id, home_id, away_id, commence
                )

                base = _BASE_ODDS[(home, away)]
                for bm_key, factor in _BOOKMAKER_FACTORS.items():
                    bm_id = bookmaker_ids[bm_key]
                    # Mercado 1X2
                    for outcome, price in zip(("home", "draw", "away"), base):
                        repo.insert_odds(
                            conn, event_id, bm_id, "h2h", outcome,
                            round(price * factor, 3), None, captured_at,
                        )
                        odds_rows += 1
                    # Mercados adicionales (totals, btts, corners, cards)
                    for market, point, outcomes in _EXTRA_MARKETS:
                        for outcome, price in outcomes:
                            repo.insert_odds(
                                conn, event_id, bm_id, market, outcome,
                                round(price * factor, 3), point, captured_at,
                            )
                            odds_rows += 1
                events_created += 1

    return {"events": events_created, "odds_rows": odds_rows}


if __name__ == "__main__":
    print(run())
