import {
  defaultEnd,
  eventFormValues,
  priceText,
  toEventFields,
  validateEventForm,
} from "@/app/lib/event-form";
import type { ApiEvent } from "@/app/types";

const api: ApiEvent = {
  id: 12,
  slug: "neon-frost-abc123",
  title: "Neon Frost",
  description: "Glow paint at the door.",
  dateTime: "2027-01-16T03:00:00Z",
  endTime: "2027-01-16T07:00:00Z",
  createdAt: "2026-12-01T00:00:00Z",
  location: "Old Port",
  price: "$15",
  organizerId: "frosh-crew",
  organizerName: "Frosh Crew",
  followers: 0,
  images: [],
  promoted: false,
  capacity: 300,
  registered: 0,
  topics: ["dance"],
  formats: ["party"],
  sourceUrl: null,
  room: "Main tent",
  address: null,
  directions: null,
  goodToKnow: [{ title: "Age", text: "18 and over" }],
};

describe("the event form's values", () => {
  it("saves an untouched event back as it was, in Montreal time", () => {
    const values = eventFormValues(api, "");
    expect(values).toMatchObject({ startDay: "2027-01-15", startTime: "22:00", price: "15" });
    expect(toEventFields(values)).toMatchObject({
      dateTime: "2027-01-16T03:00:00.000Z",
      endTime: "2027-01-16T07:00:00.000Z",
      location: "Old Port",
      room: "Main tent",
      price: "$15",
      capacity: 300,
      goodToKnow: api.goodToKnow,
    });
  });

  it("does not call an imported event free when its post named no price", () => {
    const imported = { ...api, price: null, sourceUrl: "https://instagram.com/p/x" };
    expect(eventFormValues(imported, "").pricing).toBeNull();
    expect(eventFormValues({ ...api, price: null }, "").pricing).toBe("free");
  });

  it("writes a number as dollars and leaves words alone", () => {
    expect(priceText("paid", "15")).toBe("$15");
    expect(priceText("paid", "12,50 $")).toBe("$12,50");
    expect(priceText("paid", "Pay what you can")).toBe("Pay what you can");
    expect(priceText("free", "15")).toBe("Free");
  });

  it("puts the end two hours after the start, over midnight as well", () => {
    expect(defaultEnd("2027-01-15", "22:30")).toEqual({ endDay: "2027-01-16", endTime: "00:30" });
    expect(defaultEnd("2027-01-15", "")).toEqual({ endDay: "", endTime: "" });
  });
});

describe("what the event form refuses", () => {
  it("names every required field that is empty", () => {
    expect(Object.keys(validateEventForm(eventFormValues(undefined, ""))).sort()).toEqual([
      "clubId",
      "description",
      "endDay",
      "place",
      "startDay",
      "title",
    ]);
  });

  it("refuses an end before the start, a price with no amount, no spots and half a fact", () => {
    const values = eventFormValues(api, "");
    expect(validateEventForm(values)).toEqual({});
    expect(validateEventForm({ ...values, endDay: "2027-01-15", endTime: "21:00" }).endDay).toMatch(/after/);
    expect(validateEventForm({ ...values, price: " " }).price).toBeDefined();
    expect(validateEventForm({ ...values, spots: "0" }).spots).toBeDefined();
    expect(validateEventForm({ ...values, notes: [{ title: "Age", text: "" }] }).notes).toBeDefined();
  });
});
