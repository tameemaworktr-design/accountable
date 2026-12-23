import { screen, waitFor } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { expect, test, vi } from "vitest";
import { show } from "../test/render";
import { Confirm, Modal } from "./dialogs";

function Opener({ dialog }: { dialog: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && dialog(() => setOpen(false))}
    </>
  );
}

test("a dialog starts on its first field and gives focus back when it closes", async () => {
  const { user } = show(
    <Opener
      dialog={(close) => (
        <Modal title="Add note" onClose={close}>
          <input aria-label="Note" />
        </Modal>
      )}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByRole("dialog", { name: "Add note" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Note" })).toHaveFocus();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.getByRole("button", { name: "Open" })).toHaveFocus());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a dialog with no fields still takes focus", async () => {
  show(
    <Modal title="Couldn't open the form" onClose={vi.fn()}>
      Try later.
    </Modal>,
  );
  await waitFor(() => expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement));
});

test("a question starts on Cancel, and gives focus back", async () => {
  const onConfirm = vi.fn();
  const { user } = show(
    <Opener
      dialog={(close) => (
        <Confirm title="Delete it?" action="Delete" onConfirm={onConfirm} onClose={close}>
          It will be gone.
        </Confirm>
      )}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByRole("alertdialog", { name: "Delete it?" })).toHaveAccessibleDescription("It will be gone.");
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(screen.getByRole("button", { name: "Open" })).toHaveFocus());
  expect(onConfirm).not.toHaveBeenCalled();
});

test("a confirmed action can't be sent twice while it's under way", async () => {
  let finish = () => {};
  const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  const { user } = show(
    <Confirm title="Delete it?" action="Delete" onConfirm={onConfirm} onClose={vi.fn()}>
      It will be gone.
    </Confirm>,
  );
  const action = screen.getByRole("button", { name: "Delete" });
  await user.click(action);
  expect(action).toBeDisabled();
  await user.click(action);
  expect(onConfirm).toHaveBeenCalledOnce();
  finish();
  await waitFor(() => expect(action).toBeEnabled());
});
