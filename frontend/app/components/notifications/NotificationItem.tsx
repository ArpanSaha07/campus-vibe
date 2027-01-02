import Image from "next/image";
import Link from "next/link";
import { CalendarClock, CalendarPlus, ClipboardCheck, Clock, Megaphone, Ticket, UsersRound } from "lucide-react";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { timeAgo, type AppNotification, type NotificationKind } from "@/app/lib/notifications";

const BADGES: Record<NotificationKind, { Icon: typeof Clock; colour: string }> = {
  reminder: { Icon: Clock, colour: "bg-neon-yellow" },
  "event-moved": { Icon: CalendarClock, colour: "bg-neon-pink" },
  registration: { Icon: Ticket, colour: "bg-neon-cyan" },
  "team-reminder": { Icon: UsersRound, colour: "bg-neon-lavender" },
  "new-event": { Icon: CalendarPlus, colour: "bg-neon-cyan" },
  invitation: { Icon: Megaphone, colour: "bg-white" },
  "club-request": { Icon: ClipboardCheck, colour: "bg-neon-pink" },
};

export default function NotificationItem({
  notification,
  unread,
  now,
  onOpen,
}: {
  notification: AppNotification;
  unread: boolean;
  now: Date;
  onOpen?: () => void;
}) {
  const { kind, href, at, before, subject, after, image, tileName } = notification;
  const { Icon, colour } = BADGES[kind];

  return (
    <Link
      href={href}
      onClick={onOpen}
      className="flex items-center gap-[18px] rounded-row p-3 text-white hover:bg-night-600"
    >
      <span className="relative flex-none">
        {image ? (
          <Image
            src={image}
            alt=""
            width={56}
            height={56}
            className="h-14 w-14 rounded-control object-cover"
          />
        ) : (
          <InitialsTile name={tileName} className="h-14 w-14 text-[17px]" />
        )}
        <span
          aria-hidden="true"
          className={`absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-night-800 text-night-900 ${colour}`}
        >
          <Icon className="h-[13px] w-[13px]" strokeWidth={2.4} />
        </span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base leading-snug text-balance">
          {before && `${before} `}
          <b>{subject}</b>
          {after && ` ${after}`}
        </span>
        <span className="text-sm text-haze-200">{timeAgo(at, now)}</span>
      </span>
      {unread && (
        <span role="img" aria-label="New" className="h-2.5 w-2.5 flex-none rounded-full bg-neon-pink" />
      )}
    </Link>
  );
}
