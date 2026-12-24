import { Search } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useRecords } from "../api/queries";
import { findRecords, type Result, type ResultGroup } from "../lib/search";
import { Button } from "./ui";

/** Finds any organization, contact or deal by its name, from every page. */
export function SearchBox() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(0);
  const navigate = useNavigate();
  const id = useId();

  // Only loaded while in use, so a saved change on another page doesn't reload all three
  const organizations = useRecords("organizations", open);
  const contacts = useRecords("contacts", open);
  const deals = useRecords("deals", open);
  const queries = [organizations, contacts, deals];
  const ready = organizations.data && contacts.data && deals.data;
  const groups = ready
    ? findRecords({ organizations: organizations.data, contacts: contacts.data, deals: deals.data }, search)
    : [];
  const results = groups.flatMap((group) => group.results);
  const showing = open && search.trim() !== "";
  const current = Math.min(chosen, results.length - 1);
  const optionId = (index: number) => `${id}-${index}`;

  function finish() {
    setSearch("");
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") setOpen(false);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (showing && results.length > 0) setChosen((current + step + results.length) % results.length);
    }
    if (event.key === "Enter" && showing && results[current]) {
      void navigate(results[current].address);
      finish();
    }
  }

  return (
    <div
      className="relative w-full max-w-[440px]"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <Search size={17} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-quiet" />
      <input
        type="text"
        role="combobox"
        aria-label="Search everything"
        aria-expanded={showing}
        aria-controls={`${id}-results`}
        aria-autocomplete="list"
        aria-activedescendant={showing && results[current] ? optionId(current) : undefined}
        autoComplete="off"
        placeholder="Search organizations, contacts and deals"
        value={search}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setSearch(event.target.value);
          setChosen(0);
          setOpen(true);
        }}
        className="w-full rounded-[10px] border border-outline bg-surface py-2 pr-3 pl-9 placeholder:text-quiet"
      />
      {showing && (
        <div className="absolute inset-x-0 top-full mt-2 overflow-hidden rounded-[14px] bg-surface shadow-lifted">
          <div className="max-h-[70vh] overflow-y-auto p-2 [scrollbar-width:thin]">
            {ready && results.length > 0 ? (
              <ResultList
                id={`${id}-results`}
                groups={groups}
                current={current}
                optionId={optionId}
                onChoose={setChosen}
                onOpen={finish}
              />
            ) : (
              <Instead
                text={search.trim()}
                failed={queries.some((query) => query.isError && !query.data)}
                loaded={Boolean(ready)}
                onRetry={() => queries.forEach((query) => query.isError && void query.refetch())}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** What to show when there are no results: that it's loading, that it failed, or that nothing matches. */
function Instead(props: { text: string; failed: boolean; loaded: boolean; onRetry: () => void }) {
  if (props.failed) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 px-3 py-2">
        <p>Couldn't load the records to search.</p>
        <Button onClick={props.onRetry}>Try again</Button>
      </div>
    );
  }
  return (
    <p role="status" className="px-3 py-2 break-words text-quiet">
      {props.loaded ? `Nothing matches "${props.text}".` : "Loading the records to search"}
    </p>
  );
}

function ResultList({
  id,
  groups,
  current,
  optionId,
  onChoose,
  onOpen,
}: {
  id: string;
  groups: ResultGroup[];
  current: number;
  optionId: (index: number) => string;
  onChoose: (index: number) => void;
  onOpen: () => void;
}) {
  const starts = groups.map((_, i) => groups.slice(0, i).reduce((sum, { results }) => sum + results.length, 0));
  return (
    <div id={id} role="listbox" aria-label="Search results" className="grid gap-2">
      {groups.map(({ kind, title, results, more }, g) => (
        <div key={kind} role="group" aria-labelledby={`${id}-${kind}`}>
          <p id={`${id}-${kind}`} className="px-3 pt-1 text-small font-semibold text-quiet">
            {title}
          </p>
          {results.map((result, i) => {
            const index = starts[g]! + i;
            return (
              <Option
                key={result.address}
                id={optionId(index)}
                result={result}
                isCurrent={index === current}
                onPoint={() => onChoose(index)}
                onOpen={onOpen}
              />
            );
          })}
          {more > 0 && <p className="px-3 py-1 text-small text-quiet">{more} more. Type more of the name.</p>}
        </div>
      ))}
    </div>
  );
}

function Option(props: { id: string; result: Result; isCurrent: boolean; onPoint: () => void; onOpen: () => void }) {
  const { id, result, isCurrent, onPoint, onOpen } = props;
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (isCurrent) link.current?.scrollIntoView({ block: "nearest" });
  }, [isCurrent]);
  return (
    <Link
      ref={link}
      id={id}
      to={result.address}
      role="option"
      aria-selected={isCurrent}
      tabIndex={-1}
      // Keeps the typing in the search box while a result is pressed
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={onPoint}
      onClick={onOpen}
      className={`block rounded-[10px] px-3 py-1.5 ${isCurrent ? "bg-badge" : ""}`}
    >
      <span className="block font-medium break-words">{result.name}</span>
      {result.organization && <span className="block text-small break-words text-quiet">{result.organization}</span>}
    </Link>
  );
}
