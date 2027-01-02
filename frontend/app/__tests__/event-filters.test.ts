import { featuredFirst, filterEvents, heroEvents, type FilterKey } from "@/app/lib/event-filters";
import { makeEvent } from "@/app/test-utils/fixtures";
import type { EventInstance } from "@/app/types";

// Wednesday 16 September 2026, noon in Montreal.
const NOW = new Date("2026-09-16T16:00:00Z");
const ids = (events: EventInstance[]) => events.map((e) => Number(e.eventId));
const kept = (key: FilterKey, events: EventInstance[], interests?: string[]) =>
  ids(filterEvents(events, key, NOW, interests));

describe("filterEvents", () => {
  it("reads days in Montreal, not in UTC", () => {
    // 01:30 UTC on Thursday is Wednesday evening in Montreal.
    const lateWednesday = makeEvent(1, "2026-09-17T01:30:00Z");
    expect(kept("tonight", [lateWednesday])).toEqual([1]);
    expect(kept("tomorrow", [lateWednesday])).toEqual([]);
  });

  it("counts an event under way as tonight, and an afternoon one as not", () => {
    const underway = makeEvent(1, "2026-09-16T15:00:00Z");
    const afternoon = makeEvent(2, "2026-09-16T18:00:00Z");
    expect(kept("tonight", [underway, afternoon])).toEqual([1]);
  });

  it("starts the weekend on Friday evening and leaves out the next one", () => {
    const events = [
      makeEvent(1, "2026-09-18T18:00:00Z"), // Friday 2 PM
      makeEvent(2, "2026-09-18T23:00:00Z"), // Friday 7 PM
      makeEvent(3, "2026-09-20T16:00:00Z"), // Sunday noon
      makeEvent(4, "2026-09-26T16:00:00Z"), // Saturday of next week
    ];
    expect(kept("weekend", events)).toEqual([2, 3]);
  });

  it("keeps this week to seven days", () => {
    const events = [makeEvent(1, "2026-09-22T16:00:00Z"), makeEvent(2, "2026-09-23T16:00:00Z")];
    expect(kept("week", events)).toEqual([1]);
  });

  it("asks for both free and food under Free food", () => {
    const at = "2026-09-17T16:00:00Z";
    const events = [
      makeEvent(1, at, { topics: ["baking"] }),
      makeEvent(2, at, { topics: ["baking"], price: "$12" }),
      makeEvent(3, at),
    ];
    expect(kept("free-food", events)).toEqual([1]);
    expect(kept("free", events)).toEqual([1, 3]);
  });

  it("matches tags among both topics and formats", () => {
    const at = "2026-09-17T16:00:00Z";
    const events = [
      makeEvent(1, at, { formats: ["workshop"] }),
      makeEvent(2, at, { topics: ["hiking"] }),
      makeEvent(3, at, { formats: ["party"] }),
      makeEvent(4, at, { topics: ["networking"] }),
    ];
    expect(kept("workshops", events)).toEqual([1]);
    expect(kept("outdoors", events)).toEqual([2]);
    expect(kept("go-out", events)).toEqual([3]);
    expect(kept("meet-people", events)).toEqual([4]);
  });

  it("fills For you from the student's own interests", () => {
    const at = "2026-09-17T16:00:00Z";
    const events = [makeEvent(1, at, { topics: ["chess"] }), makeEvent(2, at, { topics: ["jazz"] })];
    expect(kept("for-you", events, ["jazz"])).toEqual([2]);
    expect(kept("for-you", events)).toEqual([]);
  });
});

describe("heroEvents", () => {
  it("prefers events with a photo, then puts them in date order", () => {
    const events = [
      makeEvent(1, "2026-09-17T16:00:00Z"),
      makeEvent(2, "2026-09-18T16:00:00Z", { images: ["/a.jpg"] }),
      makeEvent(3, "2026-09-19T16:00:00Z", { images: ["/b.jpg"] }),
      makeEvent(4, "2026-09-20T16:00:00Z"),
    ];
    expect(ids(heroEvents(events, 3))).toEqual([1, 2, 3]);
    expect(ids(heroEvents(events, 2))).toEqual([2, 3]);
  });

  it("puts events chosen for the homepage before any other", () => {
    const events = [
      makeEvent(1, "2026-09-17T16:00:00Z", { images: ["/a.jpg"] }),
      makeEvent(2, "2026-09-18T16:00:00Z", { images: ["/b.jpg"] }),
      makeEvent(3, "2026-09-19T16:00:00Z", { promoted: true }),
    ];
    expect(ids(heroEvents(events, 2))).toEqual([1, 3]);
  });
});

describe("featuredFirst", () => {
  it("starts with the chosen ones and keeps date order in both halves", () => {
    const at = "2026-09-17T16:00:00Z";
    const events = [1, 2, 3, 4].map((id) => makeEvent(id, at, { promoted: id === 2 || id === 4 }));
    expect(ids(featuredFirst(events))).toEqual([2, 4, 1, 3]);
  });
});
