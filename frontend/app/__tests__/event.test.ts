import { ApiError } from "@/app/lib/api";
import {
  cancelRsvp,
  rsvpToEvent,
  deleteEvent,
  deleteEventImage,
  setEventBanner,
  getEvent,
  getEventForEdit,
  listUpcomingEvents,
  updateEvent,
  uploadEventImages,
} from "@/app/lib/event";
import { PUBLIC_READ_CACHE } from "@/app/lib/cache";
import type { ApiEvent } from "@/app/types";

const mockApiFetch = jest.fn();

// ApiError is the real class: the `instanceof` check inside getEvent is exactly
// what these tests are about, and a stubbed error would not exercise it.
jest.mock("@/app/lib/api", () => {
  const actual = jest.requireActual("@/app/lib/api");
  return {
    ...actual,
    apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  };
});

const apiEvent: ApiEvent = {
  id: 12,
  title: "Chess Night",
  description: "Bring your own board",
  dateTime: "2026-10-01T18:00:00Z",
  endTime: "2026-10-01T20:00:00Z",
  createdAt: "2026-07-01T00:00:00Z",
  location: "BHive Café",
  price: null,
  organizerId: "chess-club",
  organizerName: "Chess Club",
  followers: 3,
  images: [],
  promoted: false,
  capacity: null,
  registered: 0,
  topics: ["Games"],
  formats: [],
  sourceUrl: null,
  room: null,
  address: null,
  directions: null,
  goodToKnow: [],
  ticketUrl: null,
  registrationOpensAt: null,
  registrationClosesAt: null,
  placeId: null,
  seriesId: null,
  repeats: null,
  slug: "event-abc123",
};

describe("editing an event", () => {
  beforeEach(() => jest.clearAllMocks());

  it("reads the raw event without the public cache, so null fields stay null", async () => {
    mockApiFetch.mockResolvedValue(apiEvent);

    const raw = await getEventForEdit("12");

    expect(mockApiFetch).toHaveBeenCalledWith("/api/v1/events/12", { auth: true });
    // Not "Free", "Location TBA" or 0 -- those would be saved back as real values.
    expect(raw?.price).toBeNull();
    expect(raw?.capacity).toBeNull();
  });

  it("answers null for an event that does not exist", async () => {
    mockApiFetch.mockRejectedValue(new ApiError(404, "{}"));
    await expect(getEventForEdit("99")).resolves.toBeNull();
  });

  it("sends a full replacement, emptied fields as null", async () => {
    mockApiFetch.mockResolvedValue(apiEvent);

    await updateEvent("12", {
      title: "Chess Night",
      description: "  ",
      dateTime: "2026-10-01T18:00:00.000Z",
      endTime: "2026-10-01T20:00:00.000Z",
      location: "",
      room: "",
      address: " ",
      directions: "",
      goodToKnow: [],
      ticketUrl: "",
      registrationOpensAt: null,
      registrationClosesAt: null,
      registrationPerDate: null,
      placeId: null,
      price: "",
      capacity: null,
      topics: ["games"],
      formats: [],
    });

    const [path, init] = mockApiFetch.mock.calls[0];
    expect(path).toBe("/api/v1/events/12");
    expect(init.method).toBe("PUT");
    expect(init.auth).toBe(true);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ description: null, location: null, address: null, price: null, capacity: null });
    expect(body).not.toHaveProperty("organizerId");
  });

  it("deletes with auth", async () => {
    mockApiFetch.mockResolvedValue(undefined);
    await deleteEvent("12");
    expect(mockApiFetch).toHaveBeenCalledWith("/api/v1/events/12", {
      method: "DELETE",
      auth: true,
    });
  });

  it("uploads photos as multipart under the part name files, and skips an empty pick", async () => {
    mockApiFetch.mockResolvedValue(undefined);

    await uploadEventImages("12", []);
    expect(mockApiFetch).not.toHaveBeenCalled();

    const file = new File(["x"], "a.png", { type: "image/png" });
    await uploadEventImages("12", [file]);
    const [path, init] = mockApiFetch.mock.calls[0];
    expect(path).toBe("/api/v1/events/12/images");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).getAll("files")).toHaveLength(1);
  });
});

describe("managing an event's photos", () => {
  beforeEach(() => jest.clearAllMocks());

  // By position, never by key: the server resolves the index against this
  // event's own list, so no caller can name another object.
  it("removes a photo by position and returns the event as it now stands", async () => {
    mockApiFetch.mockResolvedValue({ ...apiEvent, images: [] });

    const next = await deleteEventImage("12", 3);

    expect(mockApiFetch).toHaveBeenCalledWith("/api/v1/events/12/images/3", {
      method: "DELETE",
      auth: true,
    });
    expect(next.images).toEqual([]);
  });

  it("chooses the banner by position", async () => {
    mockApiFetch.mockResolvedValue(apiEvent);

    await setEventBanner("12", 2);

    expect(mockApiFetch).toHaveBeenCalledWith("/api/v1/events/12/images/2/banner", {
      method: "PUT",
      auth: true,
    });
  });
});

describe("getEvent", () => {
  beforeEach(() => jest.clearAllMocks());

  it("resolves the complete stored slug", async () => {
    mockApiFetch.mockResolvedValue(apiEvent);
    await expect(getEvent("event-abc123")).resolves.toMatchObject({ slug: "event-abc123" });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/v1/events/by-slug/event-abc123", PUBLIC_READ_CACHE.events);
  });

  it("refreshes a pre-upgrade cached DTO before redirecting", async () => {
    mockApiFetch.mockResolvedValueOnce({ ...apiEvent, slug: undefined }).mockResolvedValueOnce(apiEvent);
    await expect(getEvent("12")).resolves.toMatchObject({ slug: "event-abc123" });
    expect(mockApiFetch).toHaveBeenLastCalledWith("/api/v1/events/12", { cache: "no-store" });
  });

  it("rejects an API without slugs rather than creating a redirect loop", async () => {
    mockApiFetch.mockResolvedValue({ ...apiEvent, slug: undefined });
    await expect(getEvent("12")).rejects.toThrow("not been upgraded");
  });

  it("returns null for missing slugs but propagates backend errors", async () => {
    mockApiFetch.mockRejectedValueOnce(new ApiError(404, "Missing"));
    await expect(getEvent("missing-abc123")).resolves.toBeNull();
    mockApiFetch.mockRejectedValueOnce(new ApiError(503, "Unavailable"));
    await expect(getEvent("missing-abc123")).rejects.toThrow(ApiError);
  });

  it("fetches the event and maps it to the UI shape", async () => {
    mockApiFetch.mockResolvedValue(apiEvent);

    const event = await getEvent("12");

    expect(mockApiFetch).toHaveBeenCalledWith("/api/v1/events/12", PUBLIC_READ_CACHE.events);
    expect(event?.eventId).toBe("12");
    expect(event?.title).toBe("Chess Night");
    // The organizer is the club id the follow button and club link both need.
    expect(event?.organizer).toBe("chess-club");
  });

  // The distinction the event page depends on: null routes to notFound(), a
  // throw routes to error.tsx.
  it("returns null when no event has that id", async () => {
    mockApiFetch.mockRejectedValue(new ApiError(404, '{"message":"Event with id [99] not found"}'));

    await expect(getEvent("99")).resolves.toBeNull();
  });

  it("rethrows a server error instead of reporting it as missing", async () => {
    mockApiFetch.mockRejectedValue(new ApiError(500, "Internal Server Error"));

    await expect(getEvent("12")).rejects.toThrow(ApiError);
  });

  describe("ids that cannot name an event", () => {
    // Event ids are database bigints. Anything else is answered locally rather
    // than spent on a request the backend can only reject — before this, the
    // slug in the old hardcoded page produced a 500 from a Long path variable
    // that could not convert.
    it.each(["dance-party", "", "12abc", "1.5", "-3", " 12 ", "9223372036854775808", "x".repeat(48)])(
      "answers null for %p without calling the API",
      async (id) => {
        await expect(getEvent(id)).resolves.toBeNull();
        expect(mockApiFetch).not.toHaveBeenCalled();
      },
    );

    it("still accepts a plain numeric id", async () => {
      mockApiFetch.mockResolvedValue(apiEvent);

      await expect(getEvent("12")).resolves.not.toBeNull();
      expect(mockApiFetch).toHaveBeenCalled();
    });
  });
});

describe("rsvpToEvent / cancelRsvp", () => {
  it("adds and removes the signed-in user's spot", async () => {
    mockApiFetch.mockResolvedValue(undefined);
    await rsvpToEvent("12");
    expect(mockApiFetch).toHaveBeenLastCalledWith(
      "/api/v1/users/me/rsvps",
      expect.objectContaining({ method: "POST", auth: true, body: JSON.stringify({ eventId: "12" }) }),
    );
    await cancelRsvp("12");
    expect(mockApiFetch).toHaveBeenLastCalledWith(
      "/api/v1/users/me/rsvps/12",
      expect.objectContaining({ method: "DELETE", auth: true }),
    );
  });
});

// The list comes from a cache that can be older than the end of an event in it.
it("leaves out an upcoming event that ended after the list was cached", async () => {
  jest.useFakeTimers({ now: new Date("2026-10-01T20:00:00Z") });
  mockApiFetch.mockResolvedValueOnce([
    { ...apiEvent, id: 1, endTime: "2026-10-01T20:00:00Z" },
    { ...apiEvent, id: 2, endTime: "2026-10-01T20:01:00Z" },
    { ...apiEvent, id: 3, dateTime: "2026-10-02T18:00:00Z", endTime: "2026-10-02T20:00:00Z" },
  ]);
  try {
    expect((await listUpcomingEvents()).map((event) => event.eventId)).toEqual(["2", "3"]);
  } finally {
    jest.useRealTimers();
  }
});
