// Small pieces used on every screen: buttons, labels, page headings and messages.
import { type ComponentProps, type ReactNode, useId } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";
import { ApiError } from "../api/client";
import type { Activity, Status } from "../api/types";
import { STAGE_STYLE, type Stage } from "../lib/stages";

const BUTTONS = {
  main: "bg-green text-midnight font-semibold hover:bg-green-hover",
  plain: "bg-white text-midnight font-medium shadow-soft hover:bg-hover",
  quiet: "text-midnight font-medium hover:bg-midnight/8",
  danger: "bg-raspberry-deep text-white font-semibold hover:bg-[#9e1f3e]",
};

export function Button({
  look = "plain",
  className = "",
  ...rest
}: ComponentProps<"button"> & { look?: keyof typeof BUTTONS }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2 whitespace-nowrap ${BUTTONS[look]} ${className}`}
      {...rest}
    />
  );
}

export function IconButton({ label, className = "", ...rest }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-8 items-center justify-center rounded-lg text-quiet hover:bg-midnight/8 hover:text-midnight ${className}`}
      {...rest}
    />
  );
}

const linkStyle = "rounded break-words text-cerulean-deep hover:underline";
export const TextLink = ({ className = "", ...rest }: ComponentProps<typeof Link>) => (
  <Link className={`${linkStyle} ${className}`} {...rest} />
);
export const OutsideLink = ({ className = "", children, ...rest }: ComponentProps<"a">) => (
  <a className={`${linkStyle} ${className}`} target="_blank" rel="noopener noreferrer" {...rest}>
    {children}
  </a>
);

const Label = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={`inline-block rounded-md px-2 py-px text-small font-semibold whitespace-nowrap ${className}`}>
    {children}
  </span>
);

export const StageLabel = ({ stage }: { stage: Stage }) => <Label className={STAGE_STYLE[stage].label}>{stage}</Label>;

const STATUS = {
  lead: { name: "Lead", style: "bg-marigold-tint text-marigold-deep" },
  qualified: { name: "Qualified", style: "bg-cerulean-tint text-cerulean-deep" },
  customer: { name: "Customer", style: "bg-green-tint text-green-deep" },
} satisfies Record<Status, object>;
export const StatusLabel = ({ status }: { status: Status }) => (
  <Label className={STATUS[status].style}>{STATUS[status].name}</Label>
);

export const LateLabel = () => <Label className="bg-raspberry-tint text-raspberry-deep">Late</Label>;
export const OverdueLabel = () => <Label className="bg-raspberry-tint text-raspberry-deep">Overdue</Label>;
export const DueTodayLabel = () => <Label className="bg-marigold-tint text-marigold-deep">Due today</Label>;

export const ACTIVITY_NAME = { note: "Note", call: "Call", email: "Email", stage_change: "Stage" } satisfies Record<
  Activity["type"],
  string
>;
export const ActivityLabel = ({ type }: { type: Activity["type"] }) => (
  <span
    className={`inline-block min-w-13 rounded-md px-2 py-px text-center text-small font-medium ${
      type === "stage_change" ? "bg-green-tint text-green-deep" : "bg-[#e9eff0]"
    }`}
  >
    {ACTIVITY_NAME[type]}
  </span>
);

export const Count = ({ children, className = "bg-[#e9eff0]" }: { children: ReactNode; className?: string }) => (
  <span className={`figure rounded-md px-[7px] py-px text-small font-semibold ${className}`}>{children}</span>
);

/** A white panel with a heading, and room for a button beside it. */
export function Panel({
  title,
  note,
  tools,
  className = "",
  children,
}: {
  title: ReactNode;
  note?: string;
  tools?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`panel min-w-0 px-6 py-[22px] ${className}`}>
      <header className="mb-3.5 flex items-start justify-between gap-4">
        <div>
          <h2 id={id} className="flex items-center gap-2 text-panel leading-tight font-semibold">
            {title}
          </h2>
          {note && <p className="mt-0.5 text-small text-quiet">{note}</p>}
        </div>
        {tools}
      </header>
      {children}
    </section>
  );
}

/** The heading at the top of a screen. It also names the browser tab. */
export function PageTitle({ title, children, before }: { title: string; children?: ReactNode; before?: ReactNode }) {
  return (
    <header className="mb-5">
      <title>{`${title} - Accountable`}</title>
      {before}
      <div className="flex items-end justify-between gap-6">
        <h1 className="min-w-0 text-title leading-tight font-semibold tracking-[-0.02em] break-words">{title}</h1>
        {children}
      </div>
    </header>
  );
}

export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-start gap-3 py-2">
    <p className="font-serif text-[22px] leading-snug">{children}</p>
    {action}
  </div>
);

/** Shows what a request brought back, or its loading or error state until it does. */
export function Loaded<T>({
  query,
  what,
  missing,
  children,
}: {
  query: UseQueryResult<T>;
  /** Named in the messages, such as "the deals". */
  what: string;
  /** Shown instead when the record no longer exists. */
  missing?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const gone = query.error instanceof ApiError && query.error.status === 404;
  if (gone && missing) return missing;
  if (query.data !== undefined) return children(query.data);
  if (query.isPending) {
    return (
      <p role="status" className="p-6 text-quiet">
        Loading {what}
      </p>
    );
  }
  return (
    <div role="alert" className="panel flex flex-col items-start gap-4 p-6">
      <div>
        <h2 className="text-panel font-semibold">Couldn't load {what}</h2>
        <p className="text-quiet">Check that Accountable is still running, then try again.</p>
      </div>
      <Button onClick={() => query.refetch()} disabled={query.isFetching}>
        Try again
      </Button>
    </div>
  );
}
