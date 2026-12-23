"""The pipeline's stages, and the small sums and checks that depend on them."""

from datetime import date

NEW, QUALIFIED, PROPOSAL, NEGOTIATION, WON, LOST = STAGES = (
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
)
OPEN_STAGES = STAGES[:4]
FUNNEL_STAGES = STAGES[:5]
USUAL_PROBABILITY = {NEW: 10, QUALIFIED: 25, PROPOSAL: 50, NEGOTIATION: 75, WON: 100, LOST: 0}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return is_open(stage) and close_date is not None and close_date < today


def expected_revenue(value: int | None, probability: int) -> int:
    """Rounded to the nearest dollar with whole numbers, the same way as the frontend."""
    return ((value or 0) * probability + 50) // 100
