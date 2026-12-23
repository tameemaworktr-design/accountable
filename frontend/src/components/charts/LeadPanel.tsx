import type { ReactNode } from "react";
import { Link } from "react-router";
import type { DashboardFigures } from "../../api/types";
import { count, money } from "../../lib/format";
import { STAGE_FILL } from "../../lib/stages";

/** The open pipeline: the main figures, and one bar split by stage. */
export function LeadPanel({ figures }: { figures: DashboardFigures }) {
  const { open_deals, stages, months } = figures;
  const thisMonth = months.at(-1)!;
  return (
    <section aria-label="Open pipeline" className="on-dark rounded-[18px] bg-midnight px-[30px] pt-7 pb-6 text-white">
      <div className="mb-6 flex flex-wrap items-end gap-x-14 gap-y-4">
        <div className="mr-auto">
          <h2 className="text-mist">Expected revenue, US dollars</h2>
          <p className="font-mono text-[56px] leading-[1.1] font-semibold tracking-[-0.055em]">
            {money(open_deals.expected_revenue)}
          </p>
        </div>
        <Figure name="Pipeline value" value={money(open_deals.value)} note={count(open_deals.count, "open deal")} />
        <Figure name="Won this month" value={money(thisMonth.value)} note={count(thisMonth.count, "deal")} />
      </div>
      <div aria-hidden className="flex h-7 gap-[3px]">
        {open_deals.value === 0 && <span className="flex-1 rounded-[5px] bg-white/8" />}
        {stages.map(
          ({ stage, value }) =>
            value > 0 && <span key={stage} className={`rounded-[5px] ${STAGE_FILL[stage]}`} style={{ flex: value }} />,
        )}
      </div>
      <ul className="mt-3.5 grid grid-cols-4 gap-5">
        {stages.map(({ stage, value, expected_revenue }) => (
          <li key={stage}>
            <Link to="/pipeline" className="-mx-2.5 block rounded-[10px] px-2.5 py-2 hover:bg-white/8">
              <span className="flex items-center gap-2 font-medium">
                <span aria-hidden className={`size-[11px] rounded-[3px] ${STAGE_FILL[stage]}`} />
                {stage}
              </span>
              <span className="figure block text-[20px] font-semibold">{money(value)}</span>
              <span className="figure block text-small text-mist">{money(expected_revenue)} expected</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Figure = ({ name, value, note }: { name: ReactNode; value: string; note: string }) => (
  <div>
    <h2 className="text-mist">{name}</h2>
    <p className="figure text-[28px] leading-tight font-semibold">{value}</p>
    <p className="figure mt-0.5 text-small text-mist">{note}</p>
  </div>
);
