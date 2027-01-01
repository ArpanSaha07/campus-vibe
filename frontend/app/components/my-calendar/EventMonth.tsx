import { hasEnded } from "@/app/lib/event-time";
import { formatEventClock } from "@/app/lib/event-zone";
import { FLAT, hueFor } from "@/app/lib/hues";
import { eventsOnDay, layOutWeek, monthWeeks, type WeekTab } from "@/app/lib/month-events";
import { campusToday, isSameDay } from "@/app/lib/my-events";
import type { EventInstance } from "@/app/types";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** How many lines of events the height of a week holds, on a phone and on desktop. */
const LINES = 4;

function Tab({ tab }: { tab: WeekTab }) {
  const { event } = tab;
  const colour = hasEnded(event)
    ? "bg-night-600 text-haze-200"
    : `${FLAT[hueFor(event.organizerName)]} text-night-900`;
  return (
    <span
      style={{ gridColumn: `${tab.from + 1} / ${tab.to + 2}`, gridRow: tab.line + 1 }}
      className={`mr-0.5 ml-[3px] h-5 min-w-0 overflow-hidden px-1 text-xs leading-5 font-semibold whitespace-nowrap lg:mr-[5px] lg:ml-1.5 lg:h-[25px] lg:px-2 lg:text-sm lg:leading-[25px] lg:text-ellipsis ${colour} ${
        tab.continued ? "" : "rounded-l-[5px]"
      } ${tab.continues ? "" : "rounded-r-[5px]"}`}
    >
      {tab.oneDay && (
        <span className="mr-1.5 font-medium max-lg:hidden">{formatEventClock(event.dateTime)}</span>
      )}
      {event.title}
    </span>
  );
}

/** A month of events as small tabs in their days. A day with events opens through `onOpenDay`. */
export default function EventMonth({
  month,
  events,
  onOpenDay,
}: {
  month: Date;
  events: EventInstance[];
  onOpenDay: (day: Date) => void;
}) {
  const today = campusToday();

  return (
    <div className="max-lg:-mx-4">
      <div aria-hidden="true" className="grid grid-cols-7 pb-1.5 text-center text-sm font-semibold text-haze-200 lg:pb-2.5 lg:text-base">
        {WEEKDAYS.map((name) => (
          <span key={name}>
            {name[0]}
            <span className="max-lg:hidden">{name.slice(1)}</span>
          </span>
        ))}
      </div>

      <div className="overflow-hidden border-y border-neon-lavender lg:rounded-card lg:border-x">
        {monthWeeks(month).map((days, index) => {
          const week = layOutWeek(events, days, LINES);
          return (
            <div
              key={days[0].toISOString()}
              className={`relative grid h-[118px] grid-cols-7 lg:h-[156px] ${index > 0 ? "border-t border-neon-lavender" : ""}`}
            >
              {days.map((day, column) => {
                const isToday = isSameDay(day, today);
                const onDay = eventsOnDay(events, day);
                const classes = `flex items-start justify-center pt-px lg:pt-1 ${column > 0 ? "border-l border-neon-lavender" : ""}`;
                let colour = day.getMonth() === month.getMonth() ? "text-white" : "text-night-400";
                if (isToday) colour = "bg-neon-yellow text-night-900";
                const number = (
                  <span
                    aria-current={isToday ? "date" : undefined}
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-sm font-semibold lg:h-[30px] lg:w-[30px] lg:text-[17px] ${colour}`}
                  >
                    {day.getDate()}
                  </span>
                );
                if (onDay.length === 0) {
                  return (
                    <div key={day.toISOString()} className={classes}>
                      {number}
                    </div>
                  );
                }
                const date = day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() => onOpenDay(day)}
                    aria-haspopup="dialog"
                    aria-label={`${date}: ${onDay.map((event) => event.title).join(", ")}`}
                    className={`${classes} cursor-pointer -outline-offset-2 hover:bg-night-800`}
                  >
                    {number}
                  </button>
                );
              })}

              {/* Above the days, so a long event crosses the lines between them. The
                  days take the taps and say the names. */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-[26px] grid auto-rows-[22px] grid-cols-7 lg:top-[38px] lg:auto-rows-[28px]"
              >
                {week.tabs.map((tab) => (
                  <Tab key={tab.event.eventId} tab={tab} />
                ))}
                {week.hidden.map(
                  (count, column) =>
                    count > 0 && (
                      <span
                        key={column}
                        style={{ gridColumn: column + 1, gridRow: LINES }}
                        className="text-center text-xs leading-5 font-bold text-white lg:text-sm lg:leading-[25px]"
                      >
                        +{count}
                        <span className="max-lg:hidden"> more</span>
                      </span>
                    ),
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
