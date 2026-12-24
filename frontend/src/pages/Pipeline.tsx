import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useRecords, useSave } from "../api/queries";
import type { Deal } from "../api/types";
import { Board } from "../components/Board";
import { DealForm } from "../components/DealForm";
import { FormDialog, TextField } from "../components/FormDialog";
import { Loaded, PageTitle } from "../components/ui";
import { openTotals } from "../lib/board";
import { money } from "../lib/format";
import type { Stage } from "../lib/stages";
import { useBoard } from "../lib/useBoard";

export function Pipeline() {
  const deals = useRecords("deals");
  return (
    <Loaded query={deals} what="the pipeline">
      {(saved) => <PipelineBoard saved={saved} />}
    </Loaded>
  );
}

function PipelineBoard({ saved }: { saved: Deal[] }) {
  const { deals, move, reopened, dismissReopened } = useBoard(saved);
  const [adding, setAdding] = useState<Stage | null>(null);
  const totals = openTotals(deals);
  return (
    // Fills the screen below the top bar and the page's own padding, so each column scrolls by itself
    <div className="-mb-4 flex h-[calc(100vh-100px)] min-h-[480px] flex-col">
      <PageTitle title="Pipeline">
        <dl aria-label="Open deals" className="flex gap-9 text-right">
          <Total label="Open deals" value={String(totals.count)} />
          <Total label="Total value, US dollars" value={money(totals.value)} />
          <Total label="Expected revenue, US dollars" value={money(totals.expected_revenue)} />
        </dl>
      </PageTitle>
      <Board deals={deals} onMove={move} onAdd={setAdding} />
      {adding && <DealForm start={{ stage: adding }} onClose={() => setAdding(null)} />}
      {reopened && <NewCloseDate key={reopened.id} deal={reopened} onClose={dismissReopened} />}
    </div>
  );
}

const Total = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-small text-quiet">{label}</dt>
    <dd className="figure text-[22px] leading-tight font-semibold">{value}</dd>
  </div>
);

/** Asked when a won or lost deal is dragged back to an open stage, which clears its close date. */
function NewCloseDate({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const form = useForm({ defaultValues: { close_date: "" } });
  const save = useSave<Deal>();
  return (
    <FormDialog
      title={`When do you expect to close ${deal.name}?`}
      form={form}
      saveLabel="Save date"
      cancelLabel="Skip"
      failure="Couldn't save the date."
      onClose={onClose}
      onSave={async (fields) => {
        await save.mutateAsync({ kind: "deals", id: deal.id, fields });
        toast.success("Deal saved");
      }}
    >
      <TextField
        wide
        label="Expected close"
        type="date"
        className="figure"
        hint="This deal is open again, so its old close date was cleared."
        error={form.formState.errors.close_date?.message}
        {...form.register("close_date", { validate: (date) => date !== "" || "Enter a date, or choose Skip." })}
      />
    </FormDialog>
  );
}
