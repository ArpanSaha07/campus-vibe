import { eventWhen, isFree, placeOf, titleSize } from "@/app/lib/event-text";
import { HUES, hueFor, initialsOf } from "@/app/lib/hues";
import { nearestEvents } from "@/app/components/event-page/MoreThatWeek";
import { makeEvent } from "@/app/test-utils/fixtures";

jest.mock("@/app/lib/event", () => ({ listUpcomingEvents: jest.fn() }));

const at = "2026-09-19T02:00:00Z"; // Friday 10 PM in Montreal

describe("event wording", () => {
  it("prints the day and hour in Montreal", () => {
    expect(eventWhen(makeEvent(1, at))).toBe("Fri Sep 18, 10 PM");
    expect(eventWhen(makeEvent(1, "2026-09-18T23:30:00Z"))).toBe("Fri Sep 18, 7:30 PM");
  });

  it("splits a typed location at its first comma", () => {
    expect(placeOf(makeEvent(1, at, { location: "Trottier Building, Room 0100, basement" }))).toEqual({
      place: "Trottier Building",
      room: "Room 0100, basement",
    });
    expect(placeOf(makeEvent(1, at, { location: "Old Port" }))).toEqual({ place: "Old Port", room: "" });
  });

  it.each([
    ["Free", true],
    ["free", true],
    ["$0", true],
    ["0.00", true],
    ["$10", false],
    ["Free for members, $5 otherwise", false],
  ])("reads the price %p as free: %p", (price, free) => {
    expect(isFree({ price })).toBe(free);
  });

  it("steps the title size down as titles get longer", () => {
    const size = (title: string) => titleSize(title, "big", "medium", "small");
    expect(size("Neon Frost")).toBe("big");
    expect(size("Ski Day at Mont-Tremblant")).toBe("medium");
    expect(size("Building AI voice agents: a hands-on workshop")).toBe("small");
  });
});

describe("tiles", () => {
  it.each([
    ["Outing Club", "OC"],
    ["The Society of Physics", "SP"],
    ["Improv", "IM"],
    ["Art & Craft", "AC"],
    ["École Polytechnique", "ÉP"],
    ["", "?"],
  ])("initials of %p are %p", (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });

  it("gives one name one colour", () => {
    expect(hueFor("Chess Club")).toBe(hueFor("Chess Club"));
    expect(HUES).toContain(hueFor("anything"));
  });
});

describe("nearestEvents", () => {
  it("takes the three closest within a week, itself left out, in date order", () => {
    const main = makeEvent(1, "2026-09-18T16:00:00Z");
    const events = [
      makeEvent(2, "2026-09-12T16:00:00Z"),
      makeEvent(3, "2026-09-17T16:00:00Z"),
      main,
      makeEvent(4, "2026-09-19T16:00:00Z"),
      makeEvent(5, "2026-09-20T16:00:00Z"),
      makeEvent(6, "2026-10-20T16:00:00Z"),
    ];
    expect(nearestEvents(events, main).map((e) => e.eventId)).toEqual(["3", "4", "5"]);
    expect(nearestEvents([makeEvent(6, "2026-10-20T16:00:00Z")], main)).toEqual([]);
  });
});
