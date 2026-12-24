import { useEffect } from "react";
import { useDashboard } from "../api/queries";
import type { Activity, FollowUp } from "../api/types";
import { LeadPanel } from "../components/charts/LeadPanel";
import { DealsWon, RevenueWon } from "../components/charts/MonthCharts";
import { SalesFunnel } from "../components/charts/SalesFunnel";
import { FollowUpCheckbox } from "../components/FollowUpCheckbox";
import { DealLink } from "../components/Timeline";
import { ActivityLabel, Count, DueTodayLabel, Empty, Loaded, PageTitle, Panel, TextLink } from "../components/ui";
import { showDate, showLongDay, showMoment, useToday } from "../lib/dates";

export function Dashboard() {
  const dashboard = useDashboard();
  const { data, refetch } = dashboard;
  const today = useToday();
  // Left open past midnight, the figures move on to the new day with the heading
  const outOfDate = data !== undefined && data.today !== today;
  useEffect(() => {
    if (outOfDate) void refetch();
  }, [outOfDate, today, refetch]);
  return (
    <>
      <PageTitle title="Dashboard">
        <p className="font-serif text-2xl leading-tight">{showLongDay(today)}</p>
      </PageTitle>
      <Loaded query={dashboard} what="the dashboard">
        {(figures) => (
          <div className="grid grid-cols-2 gap-5 *:min-w-0 [&>:first-child]:col-span-2 [&>:last-child]:col-span-2">
            <LeadPanel figures={figures} />
            <RevenueWon months={figures.months} />
            <DealsWon months={figures.months} />
            <SalesFunnel steps={figures.funnel} />
            <FollowUps followUps={figures.follow_ups} />
            <RecentActivity entries={figures.recent_activity} />
          </div>
        )}
      </Loaded>
    </>
  );
}

const RecordLink = ({ entry }: { entry: Activity }) =>
  entry.deal_id || !entry.contact_id ? (
    <DealLink entry={entry} />
  ) : (
    <TextLink to={`/contacts/${entry.contact_id}`} className="text-small">
      {entry.contact_name}
    </TextLink>
  );

const listRow =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 rounded-[10px] px-2.5 py-2 hover:bg-hover";

function FollowUps({ followUps }: { followUps: FollowUp[] }) {
  const groups = [
    {
      name: "Overdue",
      items: followUps.filter(({ due }) => due === "overdue"),
      color: "text-error",
      badge: "bg-raspberry-tint",
    },
    { name: "Upcoming", items: followUps.filter(({ due }) => due !== "overdue"), color: "", badge: undefined },
  ].filter(({ items }) => items.length > 0);
  return (
    <Panel title="Follow-ups">
      {groups.length === 0 && <Empty>Nothing left to follow up.</Empty>}
      <div className="-mx-2.5 max-h-[372px] space-y-4 overflow-y-auto [scrollbar-width:thin]">
        {groups.map(({ name, items, color, badge }) => (
          <section key={name} aria-label={name}>
            <h3 className={`mb-1 flex items-center gap-2 px-2.5 font-semibold ${color}`}>
              {name}
              <Count className={badge}>{items.length}</Count>
            </h3>
            <ul>
              {items.map((item) => (
                <li key={item.id} className={listRow}>
                  <span className="pt-px">
                    <FollowUpCheckbox activity={item} />
                  </span>
                  <div className="min-w-0">
                    <p className="line-clamp-2 break-words">{item.description}</p>
                    <RecordLink entry={item} />
                  </div>
                  {item.due === "today" ? (
                    <DueTodayLabel />
                  ) : (
                    <time
                      dateTime={item.follow_up_date}
                      className={`figure text-small leading-relaxed ${color || "text-quiet"}`}
                    >
                      {showDate(item.follow_up_date)}
                    </time>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}

const RecentActivity = ({ entries }: { entries: Activity[] }) => (
  <Panel title="Recent activity">
    {entries.length === 0 ? (
      <Empty>Nothing has happened yet.</Empty>
    ) : (
      <ul className="-mx-2.5 columns-2 gap-6">
        {entries.map((entry) => (
          <li key={entry.id} className={`${listRow} break-inside-avoid`}>
            <ActivityLabel type={entry.type} />
            <div className="min-w-0">
              <p className="line-clamp-2 break-words">{entry.description}</p>
              <RecordLink entry={entry} />
              <p className="text-small break-words text-quiet">Added by {entry.added_by}</p>
            </div>
            <time
              dateTime={entry.happened_at}
              className="figure text-small leading-relaxed whitespace-nowrap text-quiet"
            >
              {showMoment(entry.happened_at)}
            </time>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);
