import pytest


@pytest.fixture
def cards(api):
    """Proposal holds A, B, C, D from the top, and Won holds X, Y."""
    names = {}
    for stage, column in (("Proposal", "DCBA"), ("Won", "YX")):
        for name in column:
            names[name] = api.add("deals", name=name, stage=stage)
    assert api.column("Proposal") == list("ABCD")
    return names


@pytest.mark.parametrize(
    ("card", "before", "order"),
    [
        ("C", "A", "CABD"),
        ("A", "D", "BCAD"),
        ("A", None, "BCDA"),
        ("D", "B", "ADBC"),
        ("B", "C", "ABCD"),
        ("D", None, "ABCD"),
    ],
)
def test_move_within_a_column(api, cards, card, before, order):
    api.move(cards[card], "Proposal", before and cards[before])
    assert api.column("Proposal") == list(order)
    assert api.column("Won") == list("XY")


@pytest.mark.parametrize(("before", "order"), [("X", "BXY"), ("Y", "XBY"), (None, "XYB")])
def test_move_to_another_column(api, cards, before, order):
    api.move(cards["B"], "Won", before and cards[before])
    assert api.column("Won") == list(order)
    assert api.column("Proposal") == list("ACD")


def test_move_into_and_out_of_an_empty_column(api, cards):
    api.move(cards["A"], "New")
    assert (api.column("New"), api.column("Proposal")) == (["A"], list("BCD"))
    api.move(cards["A"], "Proposal", cards["B"])
    assert (api.column("New"), api.column("Proposal")) == ([], list("ABCD"))


def test_added_deals_and_deals_moved_by_the_form_go_on_top(api, cards):
    api.add("deals", name="E", stage="Proposal")
    api.edit("deals", cards["Y"], stage="Proposal")
    assert (api.column("Proposal"), api.column("Won")) == (list("YEABCD"), ["X"])


def test_editing_without_a_change_of_stage_keeps_the_place(api, cards):
    api.edit("deals", cards["C"], value=10, stage="Proposal")
    assert api.column("Proposal") == list("ABCD")


def test_deleting_closes_the_gap(api, cards):
    api.delete("deals", cards["B"])
    assert api.column("Proposal") == list("ACD")


@pytest.mark.parametrize("before", ["X", "A"])
def test_a_card_cannot_go_before_one_that_is_not_in_the_column(client, api, cards, before):
    body = {"stage": "Proposal", "before_deal_id": cards[before]["id"]}
    assert client.post(f"/api/deals/{cards['A']['id']}/move", json=body).status_code == 422
    assert api.column("Proposal") == list("ABCD")
