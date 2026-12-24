import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { show } from "../test/render";
import { TopBar } from "./TopBar";

test("holds the search box and the menu", () => {
  show(<TopBar />);
  expect(screen.getByRole("combobox", { name: "Search everything" })).toBeVisible();
  expect(screen.getByRole("button", { name: "AR, your menu" })).toBeVisible();
});
