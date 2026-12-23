export const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: readonly Stage[] = STAGES.slice(0, 4);
export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage);

export const USUAL_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};

export const closeDateLabel = (stage: Stage) => (isOpen(stage) ? "Expected close" : "Closed");

/** The brand's colors in its order, with labels in a pale tint and a darkened text color. */
export const STAGE_STYLE: Record<Stage, { solid: string; label: string; count: string }> = {
  New: { solid: "bg-green text-midnight", label: "bg-green-tint text-green-deep", count: "bg-white/50" },
  Qualified: { solid: "bg-marigold text-midnight", label: "bg-marigold-tint text-marigold-deep", count: "bg-white/50" },
  Proposal: { solid: "bg-coral text-midnight", label: "bg-coral-tint text-coral-deep", count: "bg-white/50" },
  // White is too faint on plain Cerulean at this size, so solid areas with text use the darker step
  Negotiation: {
    solid: "bg-cerulean-deep text-white",
    label: "bg-cerulean-tint text-cerulean-deep",
    count: "bg-white/20",
  },
  Won: { solid: "bg-midnight text-white", label: "bg-midnight text-white", count: "bg-white/20" },
  Lost: { solid: "bg-lost text-midnight", label: "bg-lost text-midnight", count: "bg-white/70" },
};

export const STAGE_FILL = {
  New: "bg-green",
  Qualified: "bg-marigold",
  Proposal: "bg-coral",
  Negotiation: "bg-cerulean",
} as Record<Stage, string>;

export interface StageFields {
  stage: Stage;
  probability: string;
  close_date: string;
}

/**
 * What the deal form shows after a stage is chosen, before anything is saved.
 * `saved` is the deal as it was opened, or null when adding one. `expectedClose` is the date last
 * shown while the form was at an open stage, or blank for a deal being reopened.
 */
export function chooseStage(saved: StageFields | null, expectedClose: string, next: Stage, today: string): StageFields {
  if (saved && next === saved.stage) return isOpen(next) ? { ...saved, close_date: expectedClose } : saved;
  const probability = String(USUAL_PROBABILITY[next]);
  return { stage: next, probability, close_date: isOpen(next) ? expectedClose : today };
}
