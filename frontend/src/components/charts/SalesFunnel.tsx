import { Funnel, FunnelChart, Tooltip } from "recharts";
import type { FunnelStep } from "../../api/types";
import { money } from "../../lib/format";
import { Empty } from "../ui";
import { ChartPanel, Tip } from "./ChartPanel";

const STEP_HEIGHT = 68;

/** The value reaching each stage. Every figure is always written beside its step. */
export const SalesFunnel = ({ steps }: { steps: FunnelStep[] }) => (
  <ChartPanel
    title="Sales funnel"
    note="Value reaching each stage, US dollars"
    heads={["Stage", "Value", "Share of first"]}
    rows={steps.map((s) => [s.stage, money(s.value), `${s.percent}%`])}
  >
    {steps[0]!.value === 0 ? (
      <Empty>No deals have a value yet.</Empty>
    ) : (
      <div className="relative">
        <div className="absolute inset-y-0 right-[150px] left-[100px]">
          <FunnelChart
            responsive
            style={{ width: "100%", height: STEP_HEIGHT * steps.length }}
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          >
            <Tooltip
              isAnimationActive={false}
              content={({ active, payload }) => {
                const step = payload?.[0]?.payload as FunnelStep | undefined;
                return active && step ? (
                  <Tip value={money(step.value)} label={`${step.stage}, ${step.percent}% of the first step`} />
                ) : null;
              }}
            />
            <Funnel
              data={steps}
              dataKey="value"
              nameKey="stage"
              lastShapeType="rectangle"
              fill="var(--color-cerulean)"
              stroke="var(--color-surface)"
              strokeWidth={4}
              isAnimationActive={false}
            />
          </FunnelChart>
        </div>
        <ol>
          {steps.map((step) => (
            <li key={step.stage} className="flex items-center" style={{ height: STEP_HEIGHT }}>
              <span className="mr-auto font-medium">{step.stage}</span>
              <span className="figure text-small font-semibold">{money(step.value)}</span>
              <span className="figure w-12 text-right text-small text-quiet">{step.percent}%</span>
            </li>
          ))}
        </ol>
      </div>
    )}
  </ChartPanel>
);
