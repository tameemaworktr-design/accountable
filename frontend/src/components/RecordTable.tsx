import { useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { Kind, Records } from "../api/types";
import { count } from "../lib/format";
import { features, matches, SEARCHED, type TableColumn, toColumnDefs } from "../lib/tables";
import { DeleteDialog, NOUN } from "./DeleteDialog";
import { Button, Empty, IconButton, PageTitle, TextLink } from "./ui";

/** The list of organizations, contacts or deals, with search, sorting, adding, editing and deleting. */
export function RecordTable<K extends Kind>({
  kind,
  title,
  records,
  columns,
  filter,
  onAdd,
  onEdit,
}: {
  kind: K;
  title: string;
  /** The records to search, after any filter. */
  records: Records[K][];
  /** Every column after the name. */
  columns: TableColumn<Records[K]>[];
  filter?: ReactNode;
  onAdd: () => void;
  onEdit: (record: Records[K]) => void;
}) {
  const noun = NOUN[kind];
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<Records[K] | null>(null);

  const found = useMemo(
    () => records.filter((record) => matches((SEARCHED[kind] as (r: Records[K]) => (string | null)[])(record), search)),
    [records, kind, search],
  );
  const allColumns = useMemo<TableColumn<Records[K]>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (record) => record.name,
        cell: (record) => (
          <TextLink to={`/${kind}/${record.id}`} className="font-semibold break-words">
            {record.name}
          </TextLink>
        ),
      },
      ...columns,
    ],
    [kind, columns],
  );
  const definitions = useMemo(() => toColumnDefs(allColumns), [allColumns]);
  const table = useTable({
    features,
    columns: definitions,
    data: found,
    getRowId: (record) => String(record.id),
    initialState: { sorting: [{ id: "name", desc: false }] },
    enableSortingRemoval: false,
    enableMultiSort: false,
  });

  return (
    <>
      <PageTitle title={title}>
        <p role="status" className="figure text-small text-quiet">
          {count(found.length, noun)}
        </p>
      </PageTitle>
      <div className="mb-4 flex items-center gap-4">
        <label className="relative w-[300px]">
          <span className="sr-only">Search {title.toLowerCase()}</span>
          <Search size={17} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-quiet" />
          <input
            type="search"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-[10px] border border-outline bg-white py-2 pr-3 pl-9 placeholder:text-quiet"
          />
        </label>
        {filter}
        <Button look="main" className="ml-auto" onClick={onAdd}>
          <Plus size={18} aria-hidden />
          Add {noun}
        </Button>
      </div>
      <div className="panel px-3 pb-3">
        {found.length === 0 ? (
          <div className="p-6">
            {search ? (
              <Empty action={<Button onClick={() => setSearch("")}>Clear search</Button>}>
                No {title.toLowerCase()} match "{search}".
              </Empty>
            ) : (
              <Empty>No {title.toLowerCase()} here yet.</Empty>
            )}
          </div>
        ) : (
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {table.getHeaderGroups()[0]!.headers.map((header, i) => {
                  const { numeric, width } = allColumns[i]!;
                  const direction = header.column.getIsSorted();
                  const Arrow = direction === "desc" ? ArrowDown : ArrowUp;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      style={{ width }}
                      aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}
                      className={`sticky top-0 z-10 bg-white px-1 pt-3 pb-2 first:rounded-tl-[18px] ${numeric ? "text-right" : "text-left"}`}
                    >
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={`group inline-flex items-center gap-1 rounded-md px-2 py-1 whitespace-nowrap text-small font-semibold text-quiet hover:bg-hover hover:text-midnight ${numeric ? "flex-row-reverse" : ""}`}
                      >
                        {allColumns[i]!.header}
                        <Arrow
                          size={14}
                          aria-hidden
                          className={`shrink-0 ${direction ? "text-midnight" : "opacity-0 group-hover:opacity-50"}`}
                        />
                      </button>
                    </th>
                  );
                })}
                <th scope="col" className="sticky top-0 z-10 w-[88px] rounded-tr-[18px] bg-white">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {table.getRowModel().rows.map(({ id, original }) => (
                <tr key={id} className="group">
                  {allColumns.map(({ id: column, numeric, cell, value }) => (
                    <td
                      key={column}
                      className={`px-3 py-2.5 break-words group-hover:bg-hover first:rounded-l-[10px] ${numeric ? "figure text-right text-[14px]" : ""}`}
                    >
                      {cell ? cell(original) : value(original)}
                    </td>
                  ))}
                  <td className="rounded-r-[10px] pr-2 text-right whitespace-nowrap group-hover:bg-hover">
                    <IconButton label={`Edit ${original.name}`} onClick={() => onEdit(original)}>
                      <Pencil size={16} aria-hidden />
                    </IconButton>
                    <IconButton label={`Delete ${original.name}`} onClick={() => setDeleting(original)}>
                      <Trash2 size={16} aria-hidden />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {deleting && <DeleteDialog kind={kind} record={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
