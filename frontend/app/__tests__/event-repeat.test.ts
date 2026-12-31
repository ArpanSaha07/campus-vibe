import { nextOfEach, repeatDays, repeatLabel, repeatSummary } from "@/app/lib/event-repeat";

// The same cases as `RepeatTest.java`, so the form promises what the backend makes.
it("counts the dates as the backend does", () => {
  expect(repeatDays("WEEKLY", "2027-01-12", "2027-01-26")).toEqual(["2027-01-12", "2027-01-19", "2027-01-26"]);
  expect(repeatDays("BIWEEKLY", "2027-01-12", "2027-02-08")).toEqual(["2027-01-12", "2027-01-26"]);
  expect(repeatDays("MONTHLY", "2027-01-12", "2027-04-30")).toEqual([
    "2027-01-12",
    "2027-02-09",
    "2027-03-09",
    "2027-04-13",
  ]);
  expect(repeatDays("MONTHLY", "2027-01-29", "2027-03-31")).toEqual(["2027-01-29", "2027-02-26", "2027-03-26"]);
  expect(repeatDays("WEEKLY", "", "2027-01-26")).toEqual([]);
});

it("says it in words", () => {
  expect(repeatLabel("MONTHLY", "2027-01-12")).toBe("Every month, on the second Tuesday");
  expect(repeatLabel("MONTHLY", "2027-01-29")).toBe("Every month, on the last Friday");
  expect(repeatLabel("MONTHLY", "")).toBe("Every month");
  expect(repeatSummary(["2027-01-12", "2027-01-19"])).toBe("2 dates. The last is Tue Jan 19.");
});

it("keeps only the next date of a repeating event", () => {
  const events = [{ seriesId: "a", n: 1 }, { seriesId: null, n: 2 }, { seriesId: "a", n: 3 }, { n: 4 }];
  expect(nextOfEach(events).map(({ n }) => n)).toEqual([1, 2, 4]);
});
