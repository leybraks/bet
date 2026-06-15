"""Acceso a la base de datos compartida (SQLAlchemy Core).

El servicio Python NO es dueño del esquema: Laravel crea las tablas vía
migraciones. Aquí solo reflejamos las tablas que necesitamos leer/escribir.
"""
from sqlalchemy import create_engine, MetaData, Table
from sqlalchemy.engine import Engine

from app.config import get_settings

_engine: Engine | None = None
_metadata = MetaData()


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        settings = get_settings()
        _engine = create_engine(settings.database_url, pool_pre_ping=True, future=True)
    return _engine


def reflect_table(name: str) -> Table:
    """Refleja una tabla existente del esquema gestionado por Laravel."""
    return Table(name, _metadata, autoload_with=get_engine())
