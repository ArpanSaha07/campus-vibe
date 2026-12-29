"use client";

import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "@/app/hooks/useDialog";

/**
 * A panel over the page: a bottom sheet on a phone, a centred card from lg up.
 * Rendered into <body>, so a card that clips or moves its content cannot clip
 * or move the sheet it opened.
 */
export default function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const ref = useDialog(true, onClose);

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-night-950/78 font-outfit text-white lg:items-center lg:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sheet-in flex max-h-[90dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl bg-night-800 px-4 pt-3 pb-7 lg:max-w-[440px] lg:rounded-[18px] lg:p-6 lg:shadow-panel"
      >
        <span aria-hidden="true" className="h-[5px] w-11 flex-none self-center rounded-full bg-night-400 lg:hidden" />
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="font-neon text-xl leading-tight font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl bg-night-600 hover:bg-night-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
