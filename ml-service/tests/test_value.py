"""Tests de detección de valor, niveles de confianza y Kelly."""
from app import value


def test_implied_probability():
    assert abs(value.implied_probability(2.0) - 0.5) < 1e-9
    assert abs(value.implied_probability(1.25) - 0.8) < 1e-9


def test_remove_margin_sums_to_one():
    fair = value.remove_margin([2.0, 3.5, 4.0])
    assert abs(sum(fair) - 1.0) < 1e-9


def test_positive_edge_when_model_beats_odds():
    # Modelo cree 60%, cuota paga como si fuera 50% -> hay valor
    assert value.edge(0.60, 2.0) > 0


def test_no_edge_on_fair_odds():
    assert abs(value.edge(0.50, 2.0)) < 1e-9


def test_kelly_zero_without_value():
    # Sin ventaja, no se apuesta
    assert value.kelly_fraction(0.50, 2.0) == 0.0
    assert value.kelly_fraction(0.40, 2.0) == 0.0


def test_kelly_positive_with_value():
    f = value.kelly_fraction(0.60, 2.0)
    assert f > 0


def test_confidence_levels():
    assert value.confidence_level(0.80) == "alta"
    assert value.confidence_level(0.55) == "media"
    assert value.confidence_level(0.30) == "baja"


def test_high_prob_no_value_not_marked():
    # Favorito de prob alta pero SIN edge: no es apuesta recomendada
    sig = value.evaluate("home", model_prob=0.70, decimal_odds=1.40)
    assert sig.confidence == "alta"
    assert sig.is_value is False
    assert sig.kelly_fraction == 0.0


def test_undervalued_favorite_is_value():
    # Favorito infravalorado: prob real 0.80 pero cuota 1.40 (implica 0.714)
    sig = value.evaluate("home", model_prob=0.80, decimal_odds=1.40)
    assert sig.is_value is True
    assert sig.kelly_fraction > 0
