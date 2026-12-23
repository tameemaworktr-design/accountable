import { X } from "lucide-react";
import { AlertDialog, Dialog } from "radix-ui";
import { type ReactNode, useState } from "react";
import { Button, IconButton } from "./ui";

const overlay = "arrive fixed inset-0 z-30 bg-midnight/45";
const box =
  "arrive fixed top-1/2 left-1/2 z-40 max-h-[calc(100vh-48px)] w-[calc(100vw-48px)] -translate-1/2 overflow-y-auto rounded-[18px] bg-white p-7 shadow-lifted focus:outline-none";

/** These dialogs open without a Radix trigger, so they remember what to give focus back to. */
function useReturnFocus() {
  const [opener] = useState(() => document.activeElement);
  return (event: Event) => {
    event.preventDefault();
    if (opener instanceof HTMLElement) opener.focus();
  };
}

function focusFirstField(event: Event) {
  const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>("input, select, textarea");
  if (!field) return;
  event.preventDefault();
  field.focus();
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focusFirstField}
          onCloseAutoFocus={returnFocus}
          className={`${box} max-w-[600px]`}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <Dialog.Title className="text-[22px] leading-tight font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label="Close">
                <X size={18} aria-hidden />
              </IconButton>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Asks before doing something that can't be undone. */
export function Confirm({
  title,
  children,
  action,
  cancel = "Cancel",
  ready = true,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  action: string;
  cancel?: string;
  /** False while the question is still being worked out. */
  ready?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [working, setWorking] = useState(false);
  const returnFocus = useReturnFocus();
  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content onCloseAutoFocus={returnFocus} className={`${box} max-w-[480px]`}>
          <AlertDialog.Title className="text-[22px] leading-tight font-semibold break-words">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2.5 mb-6 break-words">{children}</div>
          </AlertDialog.Description>
          <div className="flex justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button look="quiet">{cancel}</Button>
            </AlertDialog.Cancel>
            <Button
              look="danger"
              disabled={!ready || working}
              onClick={async () => {
                setWorking(true);
                await onConfirm();
                setWorking(false);
              }}
            >
              {action}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
