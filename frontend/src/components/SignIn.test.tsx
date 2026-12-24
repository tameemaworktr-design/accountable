import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { session } from "../test/session";
import { SignIn } from "./SignIn";

async function submit(email: string, password: string) {
  const user = userEvent.setup();
  render(<SignIn />);
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

test("signs in with what was typed", async () => {
  await submit(" sam@example.com", "a password ");
  expect(session.signIn).toHaveBeenCalledExactlyOnceWith("sam@example.com", "a password ");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("asks for whatever is missing, and doesn't try", async () => {
  await submit("", "");
  expect(await screen.findByText("Enter your email.")).toBeVisible();
  expect(screen.getByText("Enter your password.")).toBeVisible();
  expect(session.signIn).not.toHaveBeenCalled();
});

test("explains a problem and keeps the email", async () => {
  session.signIn.mockResolvedValue("That email and password don't match.");
  await submit("sam@example.com", "wrong");
  expect(await screen.findByRole("alert")).toHaveTextContent("That email and password don't match.");
  expect(screen.getByLabelText("Email")).toHaveValue("sam@example.com");
});

test("the password can't be read, and the browser can fill both in", () => {
  render(<SignIn />);
  expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
  expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
});
