"""Modelo de goles Poisson / Dixon-Coles para fútbol.

Dadas las tasas esperadas de goles de local y visitante (lambda_home,
lambda_away), calcula la probabilidad de cada marcador y de ahí deriva
P(victoria local / empate / victoria visitante) y mercados de totales.

Las tasas esperadas (xG) las provee el motor de features en producción
(fuerza ofensiva/defensiva por equipo + ajuste de localía). Este módulo es
matemática pura y testeable sin base de datos.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.stats import poisson

MAX_GOALS = 10  # truncamos la grilla de marcadores


@dataclass
class MatchProbabilities:
    home: float
    draw: float
    away: float
    over_2_5: float
    under_2_5: float
    btts_yes: float  # ambos marcan
    dc_1x: float  # doble oportunidad: local o empate
    dc_12: float  # doble oportunidad: local o visitante
    dc_x2: float  # doble oportunidad: empate o visitante
    expected_home_goals: float
    expected_away_goals: float

    def as_1x2(self) -> dict[str, float]:
        return {"home": self.home, "draw": self.draw, "away": self.away}


def _dixon_coles_tau(i: int, j: int, lam: float, mu: float, rho: float) -> float:
    """Corrección de Dixon-Coles para marcadores bajos (0-0, 1-0, 0-1, 1-1)."""
    if i == 0 and j == 0:
        return 1.0 - lam * mu * rho
    if i == 0 and j == 1:
        return 1.0 + lam * rho
    if i == 1 and j == 0:
        return 1.0 + mu * rho
    if i == 1 and j == 1:
        return 1.0 - rho
    return 1.0


def score_matrix(lambda_home: float, lambda_away: float, rho: float = -0.13) -> np.ndarray:
    """Matriz de probabilidad de marcadores [home_goals, away_goals]."""
    home_goals = np.arange(MAX_GOALS + 1)
    away_goals = np.arange(MAX_GOALS + 1)
    home_pmf = poisson.pmf(home_goals, lambda_home)
    away_pmf = poisson.pmf(away_goals, lambda_away)
    matrix = np.outer(home_pmf, away_pmf)

    # Ajuste Dixon-Coles en las celdas de marcador bajo
    for i in (0, 1):
        for j in (0, 1):
            matrix[i, j] *= _dixon_coles_tau(i, j, lambda_home, lambda_away, rho)

    matrix /= matrix.sum()  # renormaliza tras la corrección
    return matrix


def predict(lambda_home: float, lambda_away: float, rho: float = -0.13) -> MatchProbabilities:
    """Probabilidades 1X2 + totales a partir de las tasas esperadas de goles."""
    m = score_matrix(lambda_home, lambda_away, rho)

    home = float(np.tril(m, -1).sum())  # home_goals > away_goals
    away = float(np.triu(m, 1).sum())   # away_goals > home_goals
    draw = float(np.trace(m))

    # Over/Under 2.5: suma de marcadores con total >= 3
    idx = np.add.outer(np.arange(MAX_GOALS + 1), np.arange(MAX_GOALS + 1))
    over = float(m[idx >= 3].sum())
    under = float(m[idx <= 2].sum())

    # BTTS: ambos >= 1 (excluye fila 0 y columna 0)
    btts = float(m[1:, 1:].sum())

    return MatchProbabilities(
        home=home,
        draw=draw,
        away=away,
        over_2_5=over,
        under_2_5=under,
        btts_yes=btts,
        dc_1x=home + draw,
        dc_12=home + away,
        dc_x2=draw + away,
        expected_home_goals=lambda_home,
        expected_away_goals=lambda_away,
    )
