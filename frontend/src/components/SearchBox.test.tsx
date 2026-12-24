import { screen, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { expect, test, vi } from "vitest";
import { contact, deal, organization, show } from "../test/render";
import { SearchBox } from "./SearchBox";

const ANSWERS: NonNullable<Parameters<typeof show>[1]> = {
  "GET organizations": { body: [organization(3, "Raman Metals")] },
  "GET contacts": { body: [contact(5, "Priya Raman", { organization_name: "Northwind" })] },
  "GET deals": { body: [deal({ id: 7, name: "Ramp repairs" })] },
};

const Address = () => <p>At {useLocation().pathname}</p>;
const box = () => screen.getByRole("combobox", { name: "Search everything" });
const options = () => screen.getAllByRole("option").map((option) => option.textContent);
const chosen = () => screen.getByRole("option", { selected: true });

function open(answers = ANSWERS) {
  return show(
    <>
      <SearchBox />
      <Address />
      <button type="button">Elsewhere</button>
    </>,
    { ...answers },
  );
}

test("asks for nothing until it's used", async () => {
  const { user } = open();
  expect(fetch).not.toHaveBeenCalled();
  await user.click(box());
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("shows what it finds in groups, and a click opens one", async () => {
  const { user } = open();
  await user.type(box(), "ram");
  expect(await screen.findByRole("group", { name: "Organizations" })).toHaveTextContent("Raman Metals");
  expect(options()).toEqual(["Raman Metals", "Priya RamanNorthwind", "Ramp repairs"]);
  await user.click(within(screen.getByRole("group", { name: "Contacts" })).getByRole("option"));
  expect(screen.getByText("At /contacts/5")).toBeVisible();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("");
});

test("works by keyboard: Down and Up go round the results, and Enter opens one", async () => {
  const { user } = open();
  await user.type(box(), "ram");
  await screen.findByRole("listbox");
  expect(chosen()).toHaveTextContent("Raman Metals");
  await user.keyboard("{ArrowUp}");
  expect(chosen()).toHaveTextContent("Ramp repairs");
  expect(box()).toHaveAttribute("aria-activedescendant", chosen().id);
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(chosen()).toHaveTextContent("Priya Raman");
  expect(box()).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(screen.getByText("At /contacts/5")).toBeVisible();
});

test("Escape closes the results and keeps the text, and leaving closes them too", async () => {
  const { user } = open();
  await user.type(box(), "ram");
  await screen.findByRole("listbox");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("ram");
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("listbox")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("says when nothing matches, and Enter then does nothing", async () => {
  const { user } = open();
  await user.type(box(), "zebra");
  expect(await screen.findByText('Nothing matches "zebra".')).toBeVisible();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(screen.getByText("At /")).toBeVisible();
});

test("says when it's still loading", async () => {
  const { user } = open();
  vi.mocked(fetch).mockReturnValue(new Promise(() => {}));
  await user.type(box(), "ram");
  expect(screen.getByRole("status")).toHaveTextContent("Loading the records to search");
});

test("explains a failure, and Try again finds the records", async () => {
  const answers = { ...ANSWERS, "GET deals": { status: 400 } };
  const { user } = show(<SearchBox />, answers);
  await user.type(box(), "ram");
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the records to search.");
  answers["GET deals"] = ANSWERS["GET deals"] as never;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("option", { name: /Ramp repairs/ })).toBeVisible();
});

test("says how many more there are", async () => {
  const deals = Array.from({ length: 8 }, (_, i) => deal({ id: i + 1, name: `Refit ${i + 1}` }));
  const { user } = open({ ...ANSWERS, "GET deals": { body: deals } });
  await user.type(box(), "refit");
  expect(await screen.findByText("2 more. Type more of the name.")).toBeVisible();
});
