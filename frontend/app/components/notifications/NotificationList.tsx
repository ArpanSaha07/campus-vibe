"use client";

import NotificationItem from "@/app/components/notifications/NotificationItem";
import { eventDaysBetween } from "@/app/lib/event-zone";
import { useNotifications } from "@/app/lib/notifications-context";

/** Today, then Earlier. The desktop panel and the phone page share it. */
export default function NotificationList({ onOpen }: { onOpen?: () => void }) {
  const { notifications, isUnread, now } = useNotifications();

  if (notifications.length === 0) {
    return (
      <p className="px-3 py-6 text-[17px] text-haze-100">
        Nothing yet. Save an event or follow a club, and reminders and new events show up here.
      </p>
    );
  }

  const isToday = (at: Date) => eventDaysBetween(at, now) <= 0;
  const groups = [
    { label: "Today", items: notifications.filter((n) => isToday(n.at)) },
    { label: "Earlier", items: notifications.filter((n) => !isToday(n.at)) },
  ].filter((group) => group.items.length > 0);

  return groups.map((group) => (
    <section key={group.label} aria-label={group.label}>
      <h3 className="mx-3 mt-3.5 mb-1 text-[15px] font-semibold text-haze-200">{group.label}</h3>
      {group.items.map((notification) => (
        <NotificationItem
          key={notification.id}
          notification={notification}
          unread={isUnread(notification)}
          now={now}
          onOpen={onOpen}
        />
      ))}
    </section>
  ));
}
