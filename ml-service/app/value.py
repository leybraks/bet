"""Detección de valor (+EV), niveles de confianza y staking con Kelly.

Núcleo de la propuesta: NO recomendamos "el que va a ganar", sino el que
está mal pagado por la casa (probabilidad real > probabilidad implícita).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

Confidence = Literal["alta", "media", "baja"]


def implied_probability(decimal_odds: float) -> float:
    """Probabilidad implícita cruda de una cuota decimal (incluye margen)."""
    return 1.0 / decimal_odds if decimal_odds > 0 else 0.0


def remove_margin(odds: list[float]) -> list[float]:
    """Quita el margen de la casa normalizando las implícitas de un mercado.

    Devuelve probabilidades "justas" que suman 1.0.
    """
    raw = [implied_probability(o) for o in odds]
    total = sum(raw)
    if total <= 0:
        return raw
    return [p / total for p in raw]


def edge(model_prob: float, decimal_odds: float) -> float:
    """Ventaja = valor esperado por unidad apostada.

    edge = model_prob * odds - 1. Positivo => apuesta con valor (+EV).
    """
    return model_prob * decimal_odds - 1.0


def kelly_fraction(model_prob: float, decimal_odds: float, fraction: float = 0.25) -> float:
    """Fracción de Kelly (fraccional) del bankroll a apostar.

    f* = (b*p - q) / b, con b = odds - 1. Acotada a [0, 1] y escalada por
    `fraction` (1/4 por defecto) para reducir varianza. Nunca negativa: si no
    hay valor, no se apuesta.
    """
    b = decimal_odds - 1.0
    if b <= 0:
        return 0.0
    p = model_prob
    q = 1.0 - p
    f = (b * p - q) / b
    return max(0.0, f) * fraction


def confidence_level(model_prob: float) -> Confidence:
    """Clasifica un pick por la probabilidad calibrada del modelo."""
    if model_prob >= 0.65:
        return "alta"
    if model_prob >= 0.50:
        return "media"
    return "baja"


@dataclass
class ValueSignal:
    outcome: str
    model_prob: float
    implied_prob: float
    decimal_odds: float
    edge: float
    confidence: Confidence
    kelly_fraction: float
    is_value: bool


def evaluate(outcome: str, model_prob: float, decimal_odds: float,
             min_edge: float = 0.0) -> ValueSignal:
    """Construye la señal de valor para un resultado dado.

    `is_value` solo es True si hay edge por encima del umbral: un favorito de
    probabilidad alta SIN edge no se marca como apuesta (su cuota baja no
    compensa el riesgo).
    """
    e = edge(model_prob, decimal_odds)
    return ValueSignal(
        outcome=outcome,
        model_prob=model_prob,
        implied_prob=implied_probability(decimal_odds),
        decimal_odds=decimal_odds,
        edge=e,
        confidence=confidence_level(model_prob),
        kelly_fraction=kelly_fraction(model_prob, decimal_odds) if e > min_edge else 0.0,
        is_value=e > min_edge,
    )
