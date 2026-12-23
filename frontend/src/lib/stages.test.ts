import { describe, expect, test } from "vitest";
import { chooseStage, closeDateLabel, type Stage, type StageFields } from "./stages";

const TODAY = "2026-12-22";
const open: StageFields = { stage: "Proposal", probability: "65", close_date: "2027-02-01" };
const won: StageFields = { stage: "Won", probability: "100", close_date: "2026-11-05" };

test.each<[Stage, string]>([
  ["New", "10"],
  ["Qualified", "25"],
  ["Negotiation", "75"],
  ["Won", "100"],
  ["Lost", "0"],
])("choosing %s sets its usual probability of %s%", (stage, probability) => {
  expect(chooseStage(open, open.close_date, stage, TODAY)).toMatchObject({ stage, probability });
});

describe("the close date", () => {
  test("is kept between open stages", () => {
    expect(chooseStage(open, "2027-03-15", "Negotiation", TODAY).close_date).toBe("2027-03-15");
  });

  test("becomes today when a deal is won or lost, or goes from one to the other", () => {
    expect(chooseStage(open, open.close_date, "Won", TODAY).close_date).toBe(TODAY);
    expect(chooseStage(won, "", "Lost", TODAY).close_date).toBe(TODAY);
  });

  test("is cleared when a deal is reopened", () => {
    expect(chooseStage(won, "", "New", TODAY)).toEqual({ stage: "New", probability: "10", close_date: "" });
  });

  test.each<[Stage, string]>([
    ["Negotiation", "Expected close"],
    ["Won", "Closed"],
    ["Lost", "Closed"],
  ])("of a deal at %s is labelled %s", (stage, label) => {
    expect(closeDateLabel(stage)).toBe(label);
  });
});

test("going back to the saved stage brings back what was saved", () => {
  expect(chooseStage(won, "", "Won", TODAY)).toEqual(won);
  expect(chooseStage(open, "2027-03-15", "Proposal", TODAY)).toEqual({ ...open, close_date: "2027-03-15" });
});

test("a new deal starts with its stage's usual probability", () => {
  expect(chooseStage(null, "", "Proposal", TODAY)).toEqual({ stage: "Proposal", probability: "50", close_date: "" });
});
