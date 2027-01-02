import {
  defaultEnd,
  eventFormValues,
  opensPerDate,
  priceText,
  registrationChanged,
  toDraftFields,
  toEventFields,
  validateDraft,
  validateEventForm,
  type EventFormValues,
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
  ticketUrl: null,
  registrationOpensAt: null,
  registrationClosesAt: null,
  placeId: null,
  seriesId: null,
  repeats: null,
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

  it("keeps the link of a paid or a free event, and refuses words", () => {
    const values = { ...eventFormValues(api, ""), ticketUrl: "showpass.com/neon-frost" };
    expect(validateEventForm(values).ticketUrl).toBeUndefined();
    expect(toEventFields(values).ticketUrl).toBe("https://showpass.com/neon-frost");
    expect(toEventFields({ ...values, pricing: "free" }).ticketUrl).toBe("");
    expect(toEventFields({ ...values, pricing: "free", registers: true }).ticketUrl).toBe("https://showpass.com/neon-frost");
    expect(toEventFields({ ...values, pricing: null }).ticketUrl).toBe("");
    expect(validateEventForm({ ...values, ticketUrl: "at the door" }).ticketUrl).toBeDefined();
    expect(validateEventForm({ ...values, ticketUrl: "javascript:alert(1)" }).ticketUrl).toBeDefined();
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

describe("drafts", () => {
  it("keeps what was typed, whole or not", () => {
    const values: EventFormValues = {
      ...eventFormValues(undefined, "chess"),
      title: "Blitz",
      startDay: "2032-01-13",
      startTime: "18:00",
      pricing: "paid",
      ticketUrl: "not yet",
      registers: true,
      opensDay: "2032-01-05",
      opensTime: "12:00",
      registrationPerDate: true,
      notes: [{ title: "Boards", text: "" }],
      repeats: "WEEKLY",
      repeatUntil: "2032-01-20",
    };
    expect(validateDraft(values)).toEqual({});
    const fields = toDraftFields(values);
    expect(fields).toMatchObject({ dateTime: "2032-01-13T23:00:00.000Z", endTime: null, location: null });
    expect(eventFormValues(fields, "chess")).toEqual(values);
  });

  it("keeps a day without a time, and a price nobody gave, as an import leaves them", () => {
    const fields = { ...toDraftFields(eventFormValues(undefined, "chess")), price: null, startDay: "2032-01-13" };
    const values = eventFormValues(fields, "chess", true);
    expect(values).toMatchObject({ startDay: "2032-01-13", startTime: "", pricing: null });
    expect(validateDraft(values)).toEqual({});
    expect(toDraftFields(values)).toMatchObject({ startDay: "2032-01-13", dateTime: null, price: null });
  });

  it("refuses only what would be lost", () => {
    const values = { ...eventFormValues(undefined, "chess"), startTime: "18:00", spots: "many" };
    expect(Object.keys(validateDraft(values)).sort()).toEqual(["spots", "startDay"]);
  });
});

it("asks for a last date that makes the event repeat, within a year", () => {
  const wrong = (repeatUntil: string) =>
    validateEventForm({
      ...eventFormValues(undefined, "chess"),
      startDay: "2032-01-13",
      repeats: "MONTHLY",
      repeatUntil,
    }).repeatUntil;
  expect(wrong("")).toBeDefined();
  expect(wrong("2032-02-09")).toBeDefined();
  expect(wrong("2033-01-14")).toBeDefined();
  expect(wrong("2032-02-10")).toBeUndefined();
});

describe("registration dates", () => {
  const free: EventFormValues = {
    ...eventFormValues({ ...api, price: "Free" }, ""),
    registers: true,
    opensDay: "2027-01-08",
    opensTime: "12:00",
    closesDay: "2027-01-13",
    closesTime: "23:59",
  };

  it("are kept in Montreal time, and only for an event people register for", () => {
    expect(validateEventForm(free)).toEqual({});
    expect(toEventFields(free)).toMatchObject({
      registrationOpensAt: "2027-01-08T17:00:00.000Z",
      registrationClosesAt: "2027-01-14T04:59:00.000Z",
    });
    expect(toEventFields({ ...free, registers: false })).toMatchObject({
      registrationOpensAt: null,
      registrationClosesAt: null,
    });
  });

  it("come back when the event is edited, and can be cleared", () => {
    const { registrationOpensAt, registrationClosesAt } = toEventFields(free);
    const edited = eventFormValues({ ...api, price: "Free", registrationOpensAt, registrationClosesAt }, "");
    expect(edited).toMatchObject({ registers: true, opensDay: "2027-01-08", closesTime: "23:59" });
    expect(registrationChanged(edited, edited)).toBe(false);
    const cleared = { ...edited, opensDay: "", opensTime: "" };
    expect(registrationChanged(cleared, edited)).toBe(true);
    expect(toEventFields(cleared).registrationOpensAt).toBeNull();
  });

  it("refuse an order that makes no sense, half a date and no way to register", () => {
    expect(validateEventForm({ ...free, closesDay: "2027-01-08", closesTime: "11:00" }).closesDay).toMatch(/after it opens/);
    expect(validateEventForm({ ...free, closesDay: "2027-01-17" }).closesDay).toMatch(/before the event ends/);
    expect(validateEventForm({ ...free, opensDay: "2027-01-17", closesDay: "", closesTime: "" }).opensDay).toMatch(/before the event ends/);
    expect(validateEventForm({ ...free, opensTime: "" }).opensDay).toMatch(/day and a time/);
    expect(validateDraft({ ...free, opensTime: "" }).opensDay).toMatch(/day and a time/);
    const nothing = { ...free, opensDay: "", opensTime: "", closesDay: "", closesTime: "" };
    expect(validateEventForm(nothing).ticketUrl).toBeDefined();
    expect(validateEventForm({ ...nothing, registers: false })).toEqual({});
  });

  it("open in turn for a weekly event and together for a run of shows, unless the club says", () => {
    expect(opensPerDate({ ...free, repeats: "WEEKLY" })).toBe(true);
    expect(opensPerDate({ ...free, repeats: "CUSTOM" })).toBe(false);
    expect(opensPerDate({ ...free, repeats: "WEEKLY" }, false)).toBe(false);
    expect(opensPerDate({ ...free, repeats: "CUSTOM", registrationPerDate: true }, false)).toBe(true);
  });
});
