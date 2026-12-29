"use client";

import { useNotifications } from "@/app/lib/notifications-context";

export default function MarkAllRead() {
  const { unreadCount, markAllRead } = useNotifications();
  if (unreadCount === 0) return null;
  return (
    <button
      type="button"
      onClick={markAllRead}
      className="h-11 flex-none cursor-pointer rounded-xl px-3 text-[15px] font-semibold whitespace-nowrap text-haze-200 hover:text-white"
    >
      Mark all as read
    </button>
  );
}
