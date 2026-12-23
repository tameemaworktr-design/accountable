import type { Contact, Status } from "../api/types";
import { Count } from "./ui";

export type StatusFilter = Status | "all";

const CHOICES: { value: StatusFilter; name: string }[] = [
  { value: "all", name: "All" },
  { value: "lead", name: "Leads" },
  { value: "qualified", name: "Qualified" },
  { value: "customer", name: "Customers" },
];

export function ContactFilter({
  contacts,
  chosen,
  onChoose,
}: {
  contacts: Contact[];
  chosen: StatusFilter;
  onChoose: (status: StatusFilter) => void;
}) {
  return (
    <div role="group" aria-label="Show contacts by status" className="flex gap-1 rounded-[12px] bg-column p-1">
      {CHOICES.map(({ value, name }) => (
        <button
          key={value}
          type="button"
          aria-pressed={chosen === value}
          onClick={() => onChoose(value)}
          className={`flex items-center gap-2 rounded-[9px] px-3 py-1.5 font-medium ${
            chosen === value ? "bg-white shadow-soft" : "text-quiet hover:text-midnight"
          }`}
        >
          {name}
          <Count>
            {value === "all" ? contacts.length : contacts.filter((contact) => contact.status === value).length}
          </Count>
        </button>
      ))}
    </div>
  );
}
