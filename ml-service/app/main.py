"""Servicio ML (FastAPI): salud, predicción y evaluación de valor.

Laravel consume estos endpoints vía HTTP interno autenticados con un token
compartido (cabecera X-Internal-Token).
"""
from __future__ import annotations

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from app.config import get_settings
from app.db import get_engine
from app.models import poisson
from app import value

app = FastAPI(title="BET ML Service", version="0.1.0")


def require_token(x_internal_token: str = Header(default="")) -> None:
    """Autenticación simple para llamadas internas desde Laravel."""
    if x_internal_token != get_settings().ml_shared_token:
        raise HTTPException(status_code=401, detail="Invalid internal token")


@app.get("/health")
def health() -> dict:
    """Estado del servicio + conectividad a la base de datos."""
    db_ok = True
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    return {"status": "ok", "database": "ok" if db_ok else "unavailable"}


class PredictRequest(BaseModel):
    lambda_home: float = Field(..., gt=0, description="Goles esperados del local (xG)")
    lambda_away: float = Field(..., gt=0, description="Goles esperados del visitante (xG)")


class PredictResponse(BaseModel):
    home: float
    draw: float
    away: float
    over_2_5: float
    under_2_5: float
    btts_yes: float
    expected_home_goals: float
    expected_away_goals: float


@app.post("/predict", response_model=PredictResponse, dependencies=[Depends(require_token)])
def predict(req: PredictRequest) -> PredictResponse:
    """Probabilidades 1X2 + totales a partir de las tasas esperadas de goles.

    En producción, las tasas esperadas las calcula el motor de features
    (fuerza ofensiva/defensiva, localía, lesiones, clima...). Este endpoint
    aísla la capa matemática y será envuelto por el pipeline en la Fase 5.
    """
    p = poisson.predict(req.lambda_home, req.lambda_away)
    return PredictResponse(**p.__dict__)


class EvaluateRequest(BaseModel):
    outcome: str
    model_prob: float = Field(..., ge=0, le=1)
    decimal_odds: float = Field(..., gt=1)
    min_edge: float = Field(default=0.0, ge=0)


@app.post("/evaluate", dependencies=[Depends(require_token)])
def evaluate(req: EvaluateRequest) -> dict:
    """Evalúa valor (+EV), nivel de confianza y tamaño Kelly de un pick."""
    signal = value.evaluate(req.outcome, req.model_prob, req.decimal_odds, req.min_edge)
    return signal.__dict__


@app.post("/ingest/seed", dependencies=[Depends(require_token)])
def ingest_seed() -> dict:
    """Carga datos de muestra (desarrollo, sin API keys)."""
    from app.ingest import seed
    return seed.run()


@app.post("/ingest/odds", dependencies=[Depends(require_token)])
def ingest_odds() -> dict:
    """Ingesta cuotas reales desde The Odds API (requiere THE_ODDS_API_KEY)."""
    from app.ingest import the_odds_api
    return the_odds_api.ingest_all()


@app.post("/ingest/scores", dependencies=[Depends(require_token)])
def ingest_scores() -> dict:
    """Ingesta resultados finales y actualiza el Elo de los equipos."""
    from app.ingest import scores
    return scores.ingest_all_scores()


@app.post("/predict/generate", dependencies=[Depends(require_token)])
def predict_generate() -> dict:
    """Genera predicciones + señales de valor para todos los partidos próximos."""
    from app.models import pipeline
    return pipeline.generate()
