import { Area, Bar, BarChart, CartesianGrid, ComposedChart, LabelList, Line, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthWon } from "../../api/types";
import { showMonth, showMonthYear } from "../../lib/dates";
import { count, money, shortMoney } from "../../lib/format";
import { AXIS, CHART_SIZE, ChartPanel, Tip } from "./ChartPanel";

const LABEL = {
  fill: "var(--color-ink)",
  fontFamily: "var(--font-mono)",
  fontSize: 13,
  fontWeight: 600,
  letterSpacing: "-0.03em",
};

/** Every month has a point to hover, but only the current one is marked and labelled. */
function currentPoint(months: MonthWon[]) {
  const last = months.length - 1;
  const falling = months[last - 1]!.value > months[last]!.value;
  return function Point({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) {
    if (index !== last || cx === undefined || cy === undefined) return <g key={index} />;
    // The label goes on whichever side of the point the line isn't
    return (
      <g key={index}>
        <circle cx={cx} cy={cy} r={6} fill="var(--color-cerulean)" stroke="var(--color-surface)" strokeWidth={2} />
        <text x={cx + 18} y={falling && cy < 170 ? cy + 26 : cy - 14} textAnchor="end" style={LABEL}>
          {money(months[last]!.value)}
        </text>
      </g>
    );
  };
}

export const RevenueWon = ({ months }: { months: MonthWon[] }) => (
  <ChartPanel
    title="Revenue won"
    note="US dollars, last 12 months"
    heads={["Month", "Revenue"]}
    rows={months.map((m) => [showMonthYear(m.month), money(m.value)])}
  >
    <ComposedChart
      responsive
      data={months}
      style={CHART_SIZE}
      margin={{ top: 24, right: 20, bottom: 0, left: 0 }}
      aria-label="Revenue won by month"
    >
      <CartesianGrid vertical={false} stroke="var(--color-lost)" />
      <XAxis dataKey="month" padding={{ left: 18, right: 18 }} tickFormatter={showMonth} interval={0} {...AXIS} />
      <YAxis
        width={56}
        tickCount={5}
        allowDecimals={false}
        tickFormatter={shortMoney}
        {...AXIS}
        tick={{ ...AXIS.tick, fontFamily: "var(--font-mono)" }}
      />
      <Tooltip
        isAnimationActive={false}
        cursor={{ stroke: "var(--color-pointer)" }}
        content={({ active, payload }) => {
          const month = payload?.[0]?.payload as MonthWon | undefined;
          return active && month ? <Tip value={money(month.value)} label={showMonthYear(month.month)} /> : null;
        }}
      />
      <Area
        dataKey="value"
        stroke="none"
        fill="var(--color-cerulean)"
        fillOpacity={0.09}
        activeDot={false}
        isAnimationActive={false}
      />
      <Line
        dataKey="value"
        stroke="var(--color-cerulean)"
        strokeWidth={2.5}
        dot={currentPoint(months)}
        activeDot={{ r: 5, fill: "var(--color-cerulean)", stroke: "var(--color-surface)", strokeWidth: 2 }}
        isAnimationActive={false}
      />
    </ComposedChart>
  </ChartPanel>
);

export const DealsWon = ({ months }: { months: MonthWon[] }) => (
  <ChartPanel
    title="Deals won"
    note="Last 12 months"
    heads={["Month", "Deals"]}
    rows={months.map((m) => [showMonthYear(m.month), String(m.count)])}
  >
    <BarChart
      responsive
      data={months}
      style={CHART_SIZE}
      margin={{ top: 24, right: 8, bottom: 0, left: 8 }}
      aria-label="Deals won by month"
    >
      <XAxis dataKey="month" tickFormatter={showMonth} interval={0} {...AXIS} />
      <YAxis hide domain={[0, (most: number) => Math.max(most, 1)]} />
      <Tooltip
        isAnimationActive={false}
        cursor={{ fill: "var(--color-hover)", stroke: "var(--color-pointer-edge)" }}
        content={({ active, payload }) => {
          const month = payload?.[0]?.payload as MonthWon | undefined;
          return active && month ? <Tip value={count(month.count, "deal")} label={showMonthYear(month.month)} /> : null;
        }}
      />
      <Bar dataKey="count" fill="var(--color-green)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
        <LabelList dataKey="count" position="top" style={LABEL} />
      </Bar>
    </BarChart>
  </ChartPanel>
);
