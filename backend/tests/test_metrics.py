import pytest
from backend.money import expected_revenue


@pytest.mark.parametrize(
    ("value", "probability", "expected"),
    [(0, 100, 0), (1, 50, 1), (1, 49, 0), (101, 50, 51), (10000, 25, 2500)],
)
def test_met_02_round_each_deal_half_up(value, probability, expected):
    assert expected_revenue(value, probability) == expected


def test_met_02_round_before_sum():
    assert sum(expected_revenue(1, 50) for _ in range(2)) == 2


@pytest.mark.parametrize(
    ("value", "probability"),
    [(-1, 10), (1, -1), (1, 101), (True, 50), (1, True), (1.5, 20)],
)
def test_data_05_reject_invalid_money_arguments(value, probability):
    with pytest.raises(ValueError):
        expected_revenue(value, probability)
