"""Configuración del servicio ML, leída del entorno."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Conexión a Postgres (compartida con Laravel)
    postgres_db: str = "bet"
    postgres_user: str = "bet"
    postgres_password: str = "secret"
    postgres_host: str = "postgres"
    postgres_port: int = 5432

    # Token compartido para autenticar llamadas desde Laravel
    ml_shared_token: str = "change-me-internal-token"

    # APIs externas
    the_odds_api_key: str = ""
    api_sports_key: str = ""

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+psycopg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
