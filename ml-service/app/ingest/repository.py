"""Capa de persistencia para la ingesta (SQLAlchemy Core + upserts Postgres).

El esquema lo crea Laravel; aquí solo reflejamos tablas e insertamos/actualizamos
con INSERT ... ON CONFLICT para que la ingesta sea idempotente.
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.engine import Connection

from app.db import reflect_table

_TABLES: dict[str, object] = {}


def _t(name: str):
    if name not in _TABLES:
        _TABLES[name] = reflect_table(name)
    return _TABLES[name]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def get_or_create_sport(conn: Connection, key: str, name: str) -> int:
    sports = _t("sports")
    stmt = insert(sports).values(
        key=key, name=name, active=True, created_at=_now(), updated_at=_now()
    ).on_conflict_do_update(index_elements=["key"], set_={"name": name})
    conn.execute(stmt)
    return conn.execute(select(sports.c.id).where(sports.c.key == key)).scalar_one()


def get_or_create_league(conn: Connection, sport_id: int, external_id: str,
                         name: str, country: str | None = None) -> int:
    leagues = _t("leagues")
    stmt = insert(leagues).values(
        sport_id=sport_id, external_id=external_id, name=name, country=country,
        active=True, created_at=_now(), updated_at=_now(),
    ).on_conflict_do_update(
        index_elements=["sport_id", "external_id"], set_={"name": name, "country": country}
    )
    conn.execute(stmt)
    return conn.execute(
        select(leagues.c.id).where(
            leagues.c.sport_id == sport_id, leagues.c.external_id == external_id
        )
    ).scalar_one()


def get_or_create_team(conn: Connection, sport_id: int, name: str,
                       external_id: str | None = None) -> int:
    teams = _t("teams")
    external_id = external_id or name  # si la API no da id, usamos el nombre
    stmt = insert(teams).values(
        sport_id=sport_id, external_id=external_id, name=name,
        created_at=_now(), updated_at=_now(),
    ).on_conflict_do_update(
        index_elements=["sport_id", "external_id"], set_={"name": name}
    )
    conn.execute(stmt)
    return conn.execute(
        select(teams.c.id).where(
            teams.c.sport_id == sport_id, teams.c.external_id == external_id
        )
    ).scalar_one()


def get_or_create_bookmaker(conn: Connection, key: str, name: str,
                            region: str | None = None) -> int:
    bookmakers = _t("bookmakers")
    stmt = insert(bookmakers).values(
        key=key, name=name, region=region, created_at=_now(), updated_at=_now()
    ).on_conflict_do_update(index_elements=["key"], set_={"name": name})
    conn.execute(stmt)
    return conn.execute(
        select(bookmakers.c.id).where(bookmakers.c.key == key)
    ).scalar_one()


def upsert_event(conn: Connection, league_id: int, external_id: str,
                 home_team_id: int, away_team_id: int,
                 commence_time: datetime, status: str = "scheduled") -> int:
    events = _t("events")
    stmt = insert(events).values(
        league_id=league_id, external_id=external_id,
        home_team_id=home_team_id, away_team_id=away_team_id,
        commence_time=commence_time, status=status,
        created_at=_now(), updated_at=_now(),
    ).on_conflict_do_update(
        index_elements=["league_id", "external_id"],
        set_={"commence_time": commence_time, "status": status, "updated_at": _now()},
    )
    conn.execute(stmt)
    return conn.execute(
        select(events.c.id).where(
            events.c.league_id == league_id, events.c.external_id == external_id
        )
    ).scalar_one()


def insert_odds(conn: Connection, event_id: int, bookmaker_id: int, market: str,
                outcome: str, price: float, point: float | None,
                captured_at: datetime) -> None:
    """Inserta una captura de cuota (histórico: una fila por captura)."""
    odds = _t("odds")
    conn.execute(insert(odds).values(
        event_id=event_id, bookmaker_id=bookmaker_id, market=market, outcome=outcome,
        price=price, point=point, captured_at=captured_at,
        created_at=_now(), updated_at=_now(),
    ))
