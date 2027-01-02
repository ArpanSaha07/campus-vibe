import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { eventDaysBetween, eventHour, formatEventWeekday } from "@/app/lib/event-zone";
import { isOngoing } from "@/app/lib/event-time";
import { isFree } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

// What the home page's chips and floor tiles mean, in one place. Slugs are from
// interest_catalogue and event_formats; an unknown one simply never matches.

export type FilterKey =
  | "all"
  | "featured"
  | "week"
  | "tonight"
  | "tomorrow"
  | "weekend"
  | "free"
  | "free-food"
  | "workshops"
  | "music"
  | "go-out"
  | "parties"
  | "meet-people"
  | "outdoors"
  | "for-you";

const FOOD = ["food-drink", "cooking", "baking", "coffee", "food-tours", "potlucks"];
const MUSIC = ["live-music", "djing", "open-mic", "karaoke", "performance"];
const GO_OUT = [...MUSIC, "party", "dance"];
const PARTIES = ["party", "dance", "nightlife"];
const MEET = ["social", "make-friends", "networking", "game-night", "potlucks"];
const OUTDOORS = [
  "outdoors",
  "hiking",
  "camping",
  "canoeing",
  "birdwatching",
  "gardening",
  "ski-snowboard",
  "trip",
];
const WORKSHOPS = ["workshop", "info-session", "study-session"];

const NIGHT_STARTS = 17;
const WEEK_DAYS = 7;

const tagged = (event: EventInstance, slugs: readonly string[]) =>
  event.formats.some((f) => slugs.includes(f)) || event.topics.some((t) => slugs.includes(t));

const inDays = (event: EventInstance, now: Date) => eventDaysBetween(now, event.dateTime);
const isNight = (event: EventInstance) => eventHour(event.dateTime) >= NIGHT_STARTS;

function isWeekend(event: EventInstance, now: Date) {
  if (inDays(event, now) >= WEEK_DAYS) return false;
  const day = formatEventWeekday(event.dateTime);
  return day === "Sat" || day === "Sun" || (day === "Fri" && isNight(event));
}

/** `title` heads the section while the filter is on; `empty` is said when nothing fits. */
const FILTERS: Record<
  FilterKey,
  { title: string; empty: string; test: (e: EventInstance, now: Date, interests: string[]) => boolean }
> = {
  all: { title: "What's on", empty: "Nothing coming up yet.", test: () => true },
  // Everything, in the order of `featuredFirst`.
  featured: { title: "What's your vibe?", empty: "No events yet", test: () => true },
  week: {
    title: "Up this week",
    empty: "Nothing this week yet.",
    test: (e, now) => inDays(e, now) < WEEK_DAYS,
  },
  tonight: {
    title: "Tonight",
    empty: "Nothing left tonight.",
    test: (e, now) => isOngoing(e, now) || (inDays(e, now) === 0 && isNight(e)),
  },
  tomorrow: {
    title: "Tomorrow",
    empty: "Nothing tomorrow yet.",
    test: (e, now) => inDays(e, now) === 1,
  },
  weekend: { title: "This weekend", empty: "Nothing this weekend yet.", test: isWeekend },
  free: { title: "Free to get in", empty: "No free events yet.", test: isFree },
  "free-food": {
    title: "Free with food",
    empty: "No free food yet.",
    test: (e) => isFree(e) && tagged(e, FOOD),
  },
  workshops: {
    title: "Workshops",
    empty: "No workshops yet.",
    test: (e) => tagged(e, WORKSHOPS),
  },
  music: { title: "Music", empty: "No music yet.", test: (e) => tagged(e, MUSIC) },
  "go-out": { title: "Go out", empty: "No parties or shows yet.", test: (e) => tagged(e, GO_OUT) },
  parties: { title: "Parties", empty: "No parties yet.", test: (e) => tagged(e, PARTIES) },
  "meet-people": {
    title: "Meet people",
    empty: "No mixers or socials yet.",
    test: (e) => tagged(e, MEET),
  },
  outdoors: { title: "Get outside", empty: "Nothing outdoors yet.", test: (e) => tagged(e, OUTDOORS) },
  "for-you": {
    title: "For you",
    empty: "Nothing that matches your interests yet.",
    test: (e, _now, interests) => e.topics.some((t) => interests.includes(t)),
  },
};

export const filterTitle = (key: FilterKey) => FILTERS[key].title;
export const filterEmpty = (key: FilterKey) => FILTERS[key].empty;

export function filterEvents(
  events: EventInstance[],
  key: FilterKey,
  now: Date,
  interests: string[] = [],
): EventInstance[] {
  return events.filter((event) => FILTERS[key].test(event, now, interests));
}

const hasPhoto = (event: EventInstance) =>
  // toEventInstance puts the placeholder in when a club added no picture.
  Number(event.images.length > 0 && event.images[0] !== FALLBACK_EVENT_IMAGE);

/** The ones a platform admin chose, then the rest. Both keep the order they came in. */
export function featuredFirst(events: EventInstance[]): EventInstance[] {
  return [...events].sort((a, b) => Number(b.promoted) - Number(a.promoted));
}

/**
 * The hero's events, soonest first. Ones chosen for the homepage go before the
 * others, then ones with a photo, because the hero is mostly photo.
 */
export function heroEvents(events: EventInstance[], count = 3): EventInstance[] {
  return [...events]
    .sort((a, b) => Number(b.promoted) - Number(a.promoted) || hasPhoto(b) - hasPhoto(a))
    .slice(0, count)
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
}
