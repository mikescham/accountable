"""Integer-cent sales calculations."""


def expected_revenue(value_cents: int, probability: int) -> int:
    if (
        isinstance(value_cents, bool)
        or not isinstance(value_cents, int)
        or value_cents < 0
    ):
        raise ValueError("value_cents must be a nonnegative integer")
    if (
        isinstance(probability, bool)
        or not isinstance(probability, int)
        or not 0 <= probability <= 100
    ):
        raise ValueError("probability must be an integer from 0 to 100")
    # All values are nonnegative: adding 50 implements half-up to the cent.
    return (value_cents * probability + 50) // 100
