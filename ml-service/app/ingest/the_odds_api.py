"""Cliente e ingesta de The Odds API (cuotas multi-casa).

Docs: https://the-odds-api.com/liveapi/guides/v4/
Endpoint usado: GET /v4/sports/{sport}/odds
"""
from __future__ import annotations

from datetime import datetime

import httpx

from app.config import get_settings
from app.db import get_engine
from app.ingest import repository as repo

BASE_URL = "https://api.the-odds-api.com/v4"

# Ligas/deportes a ingerir (clave The Odds API -> nuestro sport key + nombre liga)
# Competencias activas (ajustar según temporada; las europeas paran en verano).
DEFAULT_SPORTS = {
    "soccer_fifa_world_cup": ("soccer", "Copa del Mundo", "Internacional"),
    "soccer_conmebol_copa_libertadores": ("soccer", "Copa Libertadores", "Sudamérica"),
    "soccer_brazil_serie_b": ("soccer", "Brasil Série B", "Brazil"),
}

# The Odds API nombra los outcomes h2h con el nombre del equipo o "Draw".
def _map_outcome(name: str, home_team: str, away_team: str) -> str | None:
    if name == home_team:
        return "home"
    if name == away_team:
        return "away"
    if name.lower() == "draw":
        return "draw"
    return None


def fetch_odds(sport_key: str, regions: str = "us,uk,eu",
               markets: str = "h2h") -> list[dict]:
    """Trae las cuotas de una liga. Lanza si la key falta o la API falla."""
    settings = get_settings()
    if not settings.the_odds_api_key:
        raise RuntimeError("THE_ODDS_API_KEY no configurada")

    url = f"{BASE_URL}/sports/{sport_key}/odds"
    params = {
        "apiKey": settings.the_odds_api_key,
        "regions": regions,
        "markets": markets,
        "oddsFormat": "decimal",
    }
    resp = httpx.get(url, params=params, timeout=30)
    resp.raise_for_status()
    return resp.json()


def ingest_sport(sport_key: str, our_sport: str, league_name: str,
                 country: str) -> int:
    """Ingesta una liga: upsert de equipos/evento + captura de cuotas. Devuelve nº eventos."""
    payload = fetch_odds(sport_key)
    captured_at = datetime.utcnow()
    count = 0

    with get_engine().begin() as conn:
        sport_id = repo.get_or_create_sport(conn, our_sport, our_sport.title())
        league_id = repo.get_or_create_league(conn, sport_id, sport_key, league_name, country)

        for ev in payload:
            home = ev["home_team"]
            away = ev["away_team"]
            home_id = repo.get_or_create_team(conn, sport_id, home)
            away_id = repo.get_or_create_team(conn, sport_id, away)
            commence = datetime.fromisoformat(ev["commence_time"].replace("Z", "+00:00"))
            event_id = repo.upsert_event(conn, league_id, ev["id"], home_id, away_id, commence)

            for bm in ev.get("bookmakers", []):
                bookmaker_id = repo.get_or_create_bookmaker(conn, bm["key"], bm["title"])
                for market in bm.get("markets", []):
                    market_key = "h2h" if market["key"] == "h2h" else market["key"]
                    for oc in market.get("outcomes", []):
                        outcome = _map_outcome(oc["name"], home, away)
                        if outcome is None:
                            continue
                        repo.insert_odds(
                            conn, event_id, bookmaker_id, market_key, outcome,
                            float(oc["price"]), oc.get("point"), captured_at,
                        )
            count += 1
    return count


def ingest_all() -> dict[str, int]:
    """Ingesta todas las ligas por defecto. Devuelve {sport_key: nº eventos}."""
    results: dict[str, int] = {}
    for sport_key, (our_sport, league_name, country) in DEFAULT_SPORTS.items():
        try:
            results[sport_key] = ingest_sport(sport_key, our_sport, league_name, country)
        except Exception as exc:  # noqa: BLE001 — seguimos con las demás ligas
            results[sport_key] = -1
            print(f"[ingest] {sport_key} falló: {exc}")
    return results
