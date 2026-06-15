"""Ratings Elo y conversión a goles esperados.

Elo es un baseline transversal a deportes: cada equipo tiene un rating que sube
o baja según resultados. De la diferencia de rating (más la ventaja de local)
derivamos las tasas de goles esperadas que alimentan el modelo Poisson.

Puntos de extensión (Fase de features): `expected_goals` puede ajustarse con
forma reciente, lesiones/alineación, fatiga y clima sumando/restando a la
supremacía o a `avg_total` antes de repartir.
"""
from __future__ import annotations

import math

HOME_ADVANTAGE_ELO = 65    # ventaja de local en puntos Elo (~típico en fútbol)
GOALS_PER_ELO = 200        # ~200 puntos Elo ≈ 1 gol de supremacía
AVG_TOTAL_GOALS = 2.6      # media de goles por partido (fútbol)
MIN_LAMBDA = 0.15          # piso para evitar tasas degeneradas


def expected_score(rating_a: float, rating_b: float) -> float:
    """Probabilidad logística de que A supere a B (para actualizar ratings)."""
    return 1.0 / (1.0 + 10 ** (-(rating_a - rating_b) / 400.0))


def expected_goals(home_elo: float, away_elo: float,
                   home_advantage: float = HOME_ADVANTAGE_ELO,
                   avg_total: float = AVG_TOTAL_GOALS) -> tuple[float, float]:
    """Convierte ratings Elo en (lambda_home, lambda_away) para Poisson."""
    diff = (home_elo + home_advantage) - away_elo
    supremacy = diff / GOALS_PER_ELO  # supremacía esperada en goles
    lambda_home = max(MIN_LAMBDA, (avg_total + supremacy) / 2.0)
    lambda_away = max(MIN_LAMBDA, (avg_total - supremacy) / 2.0)
    return lambda_home, lambda_away


def update_ratings(home_elo: float, away_elo: float,
                   home_goals: int, away_goals: int, k: float = 20.0) -> tuple[float, float]:
    """Actualiza ratings tras un resultado (para usar cuando llegan resultados).

    Incluye un multiplicador por margen de goles (estilo World Football Elo).
    """
    if home_goals > away_goals:
        score_home = 1.0
    elif home_goals < away_goals:
        score_home = 0.0
    else:
        score_home = 0.5

    exp_home = expected_score(home_elo + HOME_ADVANTAGE_ELO, away_elo)
    margin = abs(home_goals - away_goals)
    multiplier = math.log(margin + 1) + 1  # más cambio cuanto mayor la goleada

    delta = k * multiplier * (score_home - exp_home)
    return home_elo + delta, away_elo - delta
