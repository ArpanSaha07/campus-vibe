import { buildNotifications, timeAgo } from "@/app/lib/notifications";
import { makeEvent } from "@/app/test-utils/fixtures";
import type { ClubCreationRequest, ClubInvitation, MyEvent, OwnershipTransfer } from "@/app/types";

// Wednesday 16 September 2026, noon in Montreal.
const NOW = new Date("2026-09-16T16:00:00Z");
const mine = (event: MyEvent["event"]): MyEvent => ({ event, saved: true, going: false }) as MyEvent;

const build = (over: Partial<Parameters<typeof buildNotifications>[0]> = {}) =>
  buildNotifications({
    now: NOW,
    myEvents: [],
    upcoming: [],
    followedClubIds: new Set(),
    invitations: [],
    transfers: [],
    clubRequests: [],
    ...over,
  });

const sentence = (n: ReturnType<typeof build>[number]) =>
  [n.before, n.subject, n.after].filter(Boolean).join(" ");

describe("buildNotifications", () => {
  it("tells a platform admin about a club waiting for review", () => {
    const [notification] = build({
      clubRequests: [
        { id: 4, userName: "Uma", name: "Robotics", requestedAt: "2026-09-16T15:00:00Z" },
      ] as ClubCreationRequest[],
    });
    expect(sentence(notification)).toBe(
      "Uma wants to start Robotics and is waiting for your review",
    );
    expect(notification.href).toBe("/admin");
  });

  it("reminds about your events in the last day before they start, until they end", () => {
    const list = build({
      myEvents: [
        mine(makeEvent(1, "2026-09-17T00:00:00Z", { title: "Tonight Show" })),
        mine(makeEvent(2, "2026-09-17T15:00:00Z", { title: "Brunch" })),
        mine(makeEvent(3, "2026-09-16T15:30:00Z", { title: "Fair" })),
        mine(makeEvent(4, "2026-09-16T10:00:00Z", { title: "Over" })),
        mine(makeEvent(5, "2026-09-20T15:00:00Z", { title: "Far" })),
      ],
    });
    expect(list.map(sentence).sort()).toEqual([
      "Brunch starts tomorrow at 11 AM",
      "Fair is happening now",
      "Tonight Show starts today at 8 PM",
    ]);
  });

  it("tells of registration opening, moving and closing, to people not going yet", () => {
    const saved = (id: number, title: string, opens: string | null, closes: string | null, more = {}) => ({
      ...mine(
        makeEvent(id, "2026-10-01T16:00:00Z", {
          title,
          registrationOpensAt: opens,
          registrationClosesAt: closes,
        }),
      ),
      ...more,
    });
    const changed = { registrationOpensChangedAt: new Date("2026-09-16T10:00:00Z") };
    const list = build({
      myEvents: [
        saved(1, "Ski", "2026-09-17T15:00:00Z", null),
        saved(2, "Chess", "2026-09-16T15:00:00Z", "2026-09-17T15:00:00Z"),
        saved(3, "Trip", "2026-09-20T16:00:00Z", null, changed),
        saved(4, "Ball", null, "2026-09-16T22:00:00Z"),
        saved(5, "Joined", null, "2026-09-16T22:00:00Z", { going: true }),
        saved(6, "Far", "2026-09-25T16:00:00Z", null),
        saved(7, "Shut", null, "2026-09-16T12:00:00Z"),
      ],
    });
    expect(list.map(sentence).sort()).toEqual([
      "Registration for Ball closes today at 6 PM",
      "Registration for Chess is open",
      "Registration for Ski opens tomorrow at 11 AM",
      "Registration for Trip now opens Sun Sep 20, 12 PM",
    ]);
  });

  it("dates today's reminder today, so it is not filed under Earlier", () => {
    const [reminder] = build({ myEvents: [mine(makeEvent(1, "2026-09-16T17:00:00Z"))] });
    expect(timeAgo(reminder.at, NOW)).not.toBe("Yesterday");
  });

  it("tells of a repeating event once, about its next date", () => {
    const at = new Date("2026-09-16T14:00:00Z");
    const dates = [20, 27].map((day) =>
      makeEvent(day, `2026-09-${day}T23:00:00Z`, { seriesId: "s", createdAt: at.toISOString() }),
    );
    const list = build({
      upcoming: dates,
      followedClubIds: new Set(["ssmu"]),
      myEvents: [...dates].reverse().map((event) => ({ ...mine(event), timeChangedAt: at }) as MyEvent),
    });
    expect(list.map(({ kind, href }) => [kind, href])).toEqual([
      ["event-moved", "/events/event-20-abc123"],
      ["new-event", "/events/event-20-abc123"],
    ]);
  });

  it("tells of a new time and place until the event is over", () => {
    const at = new Date("2026-09-16T14:00:00Z");
    const moved = (id: number, when: string, over: Partial<MyEvent>) => ({
      ...mine(makeEvent(id, when, { title: `Show ${id}`, room: "Room 5" })),
      ...over,
    });
    const list = build({
      myEvents: [
        moved(1, "2026-09-20T23:00:00Z", { timeChangedAt: at }),
        moved(2, "2026-09-20T23:00:00Z", { timeChangedAt: at, placeChangedAt: at }),
        moved(3, "2026-09-20T23:00:00Z", { placeChangedAt: at, timeChangedAt: new Date("2026-09-01T00:00:00Z") }),
        moved(4, "2026-09-10T23:00:00Z", { timeChangedAt: at }),
      ],
    });
    expect(list.map(sentence)).toEqual([
      "Show 1 has a new time: Sun Sep 20, 7 PM",
      "Show 2 has a new time and place: Sun Sep 20, 7 PM, Lower Field, Room 5",
      "Show 3 has a new place: Lower Field, Room 5",
    ]);
  });

  it("tells a club's team a day before its event, and again two hours before", () => {
    const team = (dateTime: string) => ({
      clubId: "chess",
      counts: {
        eventId: "9", slug: "s", title: "Blitz", dateTime: new Date(dateTime),
        endTime: new Date("2026-09-19T00:00:00Z"), going: 47, saved: 12, newGoing: 3, reminders: 0,
      },
    });
    const [dayBefore] = build({ teamEvents: [team("2026-09-17T15:00:00Z")] });
    expect(sentence(dayBefore)).toBe("Your event Blitz starts tomorrow at 11 AM. 47 going, 12 saved");
    expect(dayBefore.href).toBe("/manage/chess/events/9");
    const [soon] = build({ teamEvents: [team("2026-09-16T17:00:00Z")] });
    expect(soon.at).toEqual(new Date("2026-09-16T15:00:00Z"));
    expect(build({ teamEvents: [team("2026-09-18T16:00:00Z")] })).toEqual([]);
  });

  it("tells of new events from followed clubs only, for two weeks", () => {
    const created = (id: number, organizerId: string, createdAt: string) =>
      makeEvent(id, "2026-10-01T16:00:00Z", { organizerId, createdAt });
    const list = build({
      followedClubIds: new Set(["chess"]),
      upcoming: [
        created(1, "chess", "2026-09-15T16:00:00Z"),
        created(2, "chess", "2026-08-15T16:00:00Z"),
        created(3, "ski", "2026-09-15T16:00:00Z"),
      ],
    });
    expect(list.map((n) => n.href)).toEqual(["/events/event-1-abc123"]);
  });

  it("puts invitations and ownership offers in, newest first", () => {
    const list = build({
      invitations: [
        { invitationId: 7, clubName: "Chess Club", invitedAt: "2026-09-15T16:00:00Z" } as unknown as ClubInvitation,
      ],
      transfers: [
        {
          transferId: 9,
          clubName: "Ski Club",
          fromUserName: "Sam",
          createdAt: "2026-09-16T10:00:00Z",
        } as unknown as OwnershipTransfer,
      ],
    });
    expect(list.map(sentence)).toEqual([
      "Sam wants to hand you Ski Club",
      "You are invited to help run Chess Club",
    ]);
    expect(list.every((n) => n.href === "/invitations")).toBe(true);
  });
});

describe("timeAgo", () => {
  it.each([
    ["2026-09-16T15:59:40Z", "Just now"],
    ["2026-09-16T15:59:00Z", "1 minute ago"],
    ["2026-09-16T13:00:00Z", "3 hours ago"],
    ["2026-09-16T02:00:00Z", "Yesterday"],
    ["2026-09-11T16:00:00Z", "5 days ago"],
  ])("%s reads %s", (at, words) => {
    expect(timeAgo(new Date(at), NOW)).toBe(words);
  });
});
