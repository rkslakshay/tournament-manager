"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./button";

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  confirmDisabled?: boolean;
  tone?: "primary" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal confirmation built on the native <dialog> (focus trapping and Escape for free). When the
 * action destroys something, Cancel has the focus, so Enter by reflex is harmless.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  confirmDisabled,
  tone = "primary",
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  // While it closes it still shows what it asked, although that question is settled.
  const asked = useRef({ title, children });
  if (open) asked.current = { title, children };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The browser chose the first control, which can be a field in `children`.
      if (tone === "danger") cancel.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, tone]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      aria-labelledby={titleId}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-panel border border-line bg-surface p-0 text-fg shadow-lift max-sm:mb-4"
    >
      <div className="space-y-3 p-5 sm:p-6">
        <h2 id={titleId} className="font-display text-xl font-bold">
          {asked.current.title}
        </h2>
        <div className="text-sm text-soft">{asked.current.children}</div>
        <div className="flex justify-end gap-2 pt-3 max-sm:*:flex-1">
          <Button variant="secondary" onClick={onCancel} ref={cancel}>
            Cancel
          </Button>
          <Button
            variant={tone}
            onClick={onConfirm}
            disabled={confirmDisabled}
            autoFocus={tone !== "danger"}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
