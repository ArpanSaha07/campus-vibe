import { eventDays, eventsOnDay, layOutWeek, monthWeeks } from "@/app/lib/month-events";
import { makeEvent } from "@/app/test-utils/fixtures";

const JANUARY = new Date(2027, 0, 1);
/** Jan 11 to 17, a week of January 2027. */
const week = monthWeeks(JANUARY)[2];
/** Montreal is five hours behind UTC in January. */
const event = (id: number, start: string, end: string) =>
  makeEvent(id, `${start}:00-05:00`, { endTime: `${end}:00-05:00` });
const days = (e: Parameters<typeof eventDays>[0]) => {
  const { first, last } = eventDays(e);
  return [first.getDate(), last.getDate()];
};

describe("monthWeeks", () => {
  it("starts on Monday and keeps only the weeks the month touches", () => {
    const january = monthWeeks(JANUARY);
    expect(january).toHaveLength(5);
    expect(january[0][0]).toEqual(new Date(2026, 11, 28));
    expect(january[4][6]).toEqual(new Date(2027, 0, 31));
    expect(monthWeeks(new Date(2027, 1, 1))).toHaveLength(4);
    expect(monthWeeks(new Date(2027, 7, 1))).toHaveLength(6);
  });
});

describe("eventDays", () => {
  it("keeps a party that ends at 3 AM on its own night", () => {
    expect(days(event(1, "2027-01-15T22:00", "2027-01-16T03:00"))).toEqual([15, 15]);
  });

  it("covers every day of a longer event", () => {
    expect(days(event(1, "2027-01-16T18:00", "2027-01-17T17:00"))).toEqual([16, 17]);
  });

  it("keeps an event in the small hours on the day it starts", () => {
    expect(days(event(1, "2027-01-16T01:00", "2027-01-16T04:00"))).toEqual([16, 16]);
  });
});

it("lists a day's events by time, with the ones still running", () => {
  const list = [
    event(1, "2027-01-17T19:00", "2027-01-17T21:00"),
    event(2, "2027-01-16T10:00", "2027-01-17T16:00"),
    event(3, "2027-01-18T10:00", "2027-01-18T11:00"),
  ];
  expect(eventsOnDay(list, new Date(2027, 0, 17)).map((e) => e.eventId)).toEqual(["2", "1"]);
});

describe("layOutWeek", () => {
  it("gives the longest event the first line and stacks the rest under it", () => {
    const { tabs } = layOutWeek(
      [
        event(1, "2027-01-16T09:00", "2027-01-16T10:00"),
        event(2, "2027-01-16T10:00", "2027-01-17T16:00"),
      ],
      week,
      4,
    );
    expect(tabs.map(({ event: e, from, to, line }) => [e.eventId, from, to, line])).toEqual([
      ["2", 5, 6, 0],
      ["1", 5, 5, 1],
    ]);
  });

  it("marks an event that carries on from or into another week", () => {
    const { tabs } = layOutWeek([event(1, "2027-01-09T09:00", "2027-01-19T17:00")], week, 4);
    expect(tabs[0]).toMatchObject({ from: 0, to: 6, continued: true, continues: true });
  });

  it("shows as many as fit, and counts the rest only when there are more", () => {
    const five = [10, 12, 14, 16, 18].map((hour, i) =>
      event(i + 1, `2027-01-15T${hour}:00`, `2027-01-15T${hour + 1}:00`),
    );
    const full = layOutWeek(five, week, 4);
    expect(full.tabs.map((tab) => tab.event.eventId)).toEqual(["1", "2", "3"]);
    expect(full.hidden).toEqual([0, 0, 0, 0, 2, 0, 0]);

    const fits = layOutWeek(five.slice(1), week, 4);
    expect(fits.tabs).toHaveLength(4);
    expect(fits.hidden).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});
