"""Tests del modelo Poisson / Dixon-Coles."""
from app.models import poisson


def test_probabilities_sum_to_one():
    p = poisson.predict(1.5, 1.2)
    assert abs(p.home + p.draw + p.away - 1.0) < 1e-6
    assert abs(p.over_2_5 + p.under_2_5 - 1.0) < 1e-6


def test_stronger_home_team_favored():
    p = poisson.predict(2.2, 0.7)  # local mucho más fuerte
    assert p.home > p.away
    assert p.home > p.draw


def test_symmetry():
    # Si invertimos las tasas, home y away se intercambian
    p1 = poisson.predict(1.8, 1.0)
    p2 = poisson.predict(1.0, 1.8)
    assert abs(p1.home - p2.away) < 1e-6
    assert abs(p1.away - p2.home) < 1e-6
    assert abs(p1.draw - p2.draw) < 1e-6


def test_more_goals_increases_over():
    low = poisson.predict(0.8, 0.7)
    high = poisson.predict(2.5, 2.3)
    assert high.over_2_5 > low.over_2_5


def test_double_chance_probabilities():
    p = poisson.predict(1.5, 1.2)
    assert abs(p.dc_1x - (p.home + p.draw)) < 1e-9
    assert abs(p.dc_12 - (p.home + p.away)) < 1e-9
    assert abs(p.dc_x2 - (p.draw + p.away)) < 1e-9
    # cada doble oportunidad es el complemento del resultado que excluye
    assert abs(p.dc_1x + p.away - 1.0) < 1e-6
    assert abs(p.dc_12 + p.draw - 1.0) < 1e-6
    assert abs(p.dc_x2 + p.home - 1.0) < 1e-6
