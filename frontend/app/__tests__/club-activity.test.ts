import { describeActivity, groupByDay } from "@/app/lib/club-activity";
import type { ClubAuditAction, ClubAuditLog } from "@/app/types";

const entry = (
  action: ClubAuditAction,
  metadata: Record<string, string> | null = null,
  createdAt = "2026-01-15T19:14:00Z",
): ClubAuditLog => ({
  id: 1,
  action,
  entityType: "CLUB",
  entityId: null,
  actorUserId: 7,
  actorName: "Priya Nair",
  metadata,
  createdAt,
});

describe("describeActivity", () => {
  it.each([
    [entry("EVENT_CREATED", { title: "Neon Frost" }), "Priya Nair created Neon Frost"],
    [entry("EVENT_IMPORTED", { title: "Trivia" }), "Instagram import added Trivia"],
    [entry("CLUB_UPDATED", { changed: "description" }), "Priya Nair changed the club description"],
    [
      entry("CLUB_UPDATED", { changed: "name,description,links" }),
      "Priya Nair changed the club name, description, and links",
    ],
    [entry("CLUB_PHOTOS_ADDED", { count: "3" }), "Priya Nair added 3 photos"],
    [entry("CLUB_PHOTOS_ADDED", { count: "1" }), "Priya Nair added a photo"],
    [entry("CLUB_ADMIN_REMOVED"), "Priya Nair removed someone from the team"],
    [
      entry("OWNERSHIP_TRANSFER_COMPLETED", { fromName: "Alex", toName: "Priya", outgoingBecomes: "REVOKED" }),
      "Alex handed the club to Priya and left the team",
    ],
  ])("words an entry", (given, sentence) => {
    expect(describeActivity(given)).toBe(sentence);
  });

  it("names an action this build does not know instead of failing", () => {
    expect(describeActivity(entry("CLUB_PAINTED" as ClubAuditAction))).toBe("Priya Nair: CLUB_PAINTED");
  });
});

describe("groupByDay", () => {
  it("splits on Montreal's midnight, not UTC's", () => {
    const now = new Date("2026-01-15T20:00:00Z");
    const days = groupByDay(
      [
        entry("CLUB_UPDATED", null, "2026-01-15T19:14:00Z"),
        // 11:30 PM the evening before in Montreal, and already the 15th in UTC.
        entry("CLUB_UPDATED", null, "2026-01-15T04:30:00Z"),
        entry("CLUB_UPDATED", null, "2026-01-12T15:00:00Z"),
        entry("CLUB_UPDATED", null, "2026-01-12T14:00:00Z"),
      ],
      now,
    );
    expect(days.map(({ day, entries }) => [day, entries.length])).toEqual([
      ["Today", 1],
      ["Yesterday", 1],
      ["Mon Jan 12", 2],
    ]);
  });
});
