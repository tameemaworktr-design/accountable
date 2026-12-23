import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { useRecord } from "../api/queries";
import { organization, show } from "../test/render";
import { Loaded, OutsideLink, PageTitle, Panel, StatusLabel } from "./ui";

function OrganizationName({ missing }: { missing?: string }) {
  const query = useRecord("organizations", 1);
  return (
    <Loaded query={query} what="the organization" missing={missing}>
      {(loaded) => <p>{loaded.name}</p>}
    </Loaded>
  );
}

const northwind = { body: organization(1, "Northwind") };

test("a request says it's loading, then shows what came back", async () => {
  show(<OrganizationName />, { "GET organizations/1": northwind });
  expect(screen.getByRole("status")).toHaveTextContent("Loading the organization");
  expect(await screen.findByText("Northwind")).toBeVisible();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

test("a failed request is explained, and can be tried again", async () => {
  const answers: Parameters<typeof show>[1] = { "GET organizations/1": { status: 500 } };
  const { user } = show(<OrganizationName missing="It was deleted" />, answers);
  expect(await screen.findByRole("heading", { name: "Couldn't load the organization" })).toBeVisible();
  expect(screen.queryByText("It was deleted")).not.toBeInTheDocument();
  answers["GET organizations/1"] = northwind;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Northwind")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("a record that no longer exists says so instead of offering to try again", async () => {
  show(<OrganizationName missing="It was deleted" />, { "GET organizations/1": { status: 404 } });
  expect(await screen.findByText("It was deleted")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
});

test("a link to another site opens in a new tab", () => {
  show(<OutsideLink href="https://www.example.com">example.com</OutsideLink>);
  const link = screen.getByRole("link", { name: "example.com" });
  expect(link).toHaveAttribute("href", "https://www.example.com");
  expect(link).toHaveAttribute("target", "_blank");
});

test("a screen's title is its heading and names the browser tab", () => {
  show(<PageTitle title="Deals" />);
  expect(screen.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  expect(document.title).toBe("Deals - Accountable");
});

test("a panel is named by its heading and shows its note", () => {
  show(
    <Panel title="Sales by month" note="Won deals only">
      Chart
    </Panel>,
  );
  expect(screen.getByRole("region", { name: "Sales by month" })).toHaveTextContent("Won deals only");
});

test.each([
  ["lead", "Lead"],
  ["qualified", "Qualified"],
  ["customer", "Customer"],
] as const)("the %s status is shown as %s", (status, name) => {
  show(<StatusLabel status={status} />);
  expect(screen.getByText(name)).toBeVisible();
});
