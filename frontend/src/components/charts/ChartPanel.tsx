import { type ReactNode, useState } from "react";
import { Button, Panel } from "../ui";

/** A chart in a panel, with a button that shows the same figures as a table. */
export function ChartPanel({
  title,
  note,
  heads,
  rows,
  children,
}: {
  title: string;
  note: string;
  heads: string[];
  rows: string[][];
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Panel
      title={title}
      note={note}
      tools={
        <Button
          look="quiet"
          aria-label={`View ${title} as ${asTable ? "chart" : "table"}`}
          className="-mt-1 -mr-2 px-2! py-1! text-small text-cerulean-deep!"
          onClick={() => setAsTable(!asTable)}
        >
          View as {asTable ? "chart" : "table"}
        </Button>
      }
    >
      {asTable ? (
        <table className="w-full">
          <caption className="sr-only">
            {title}, {note}
          </caption>
          <thead>
            <tr>
              {heads.map((head, i) => (
                <th
                  key={head}
                  scope="col"
                  className={`px-2 py-1 text-small font-semibold text-quiet ${i ? "text-right" : "text-left"}`}
                >
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, ...figures]) => (
              <tr key={name} className="odd:bg-hover">
                <th scope="row" className="px-2 py-0.5 text-left font-medium">
                  {name}
                </th>
                {figures.map((figure, i) => (
                  <td key={heads[i + 1]} className="figure px-2 py-0.5 text-right text-small">
                    {figure}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        children
      )}
    </Panel>
  );
}

/** The exact figure for whatever is pointed at, or reached with the arrow keys. */
export const Tip = ({ value, label }: { value: string; label: string }) => (
  <div className="rounded-[10px] bg-white px-3 py-2 shadow-lifted">
    <p className="figure font-semibold">{value}</p>
    <p className="text-small text-quiet">{label}</p>
  </div>
);

export const AXIS = {
  axisLine: false,
  tickLine: false,
  tick: { fill: "var(--color-quiet)", fontSize: 13 },
} as const;
export const CHART_SIZE = { width: "100%", height: 240 } as const;
