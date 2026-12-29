"use client";

import type { ReactNode } from "react";
import { useDialog } from "@/app/hooks/useDialog";

/** The phone's chat list, sliding in over the conversation. */
export default function ChatDrawer({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useDialog(true, onClose);
  return (
    <div
      className="fixed inset-0 z-50 bg-night-950/78 lg:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Your chats"
        className="drawer-in h-full w-[326px] max-w-[85vw] rounded-r-3xl bg-night-800"
      >
        {children}
      </div>
    </div>
  );
}
