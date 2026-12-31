import { act, fireEvent, render, screen, within } from "@testing-library/react";
import EventsAgenda from "@/app/components/events-page/EventsAgenda";
import { makeEvent } from "@/app/test-utils/fixtures";

// The address is the page's only state, so the test keeps one and re-reads it.
let search = "";
let rerender = () => {};
jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));
jest.mock("@/app/components/event/EventPhotoCard", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event/SaveHeart", () => ({ __esModule: true, default: () => null }));

// Thursday January 14, 2027, 3 PM in Montreal.
const NOW = Date.parse("2027-01-14T20:00:00Z");
const EVENTS = [
  makeEvent(1, "2027-01-13T23:00:00Z", { title: "Still running", endTime: "2027-01-15T04:00:00Z" }),
  // 11 PM on the 14th in Montreal, already the 15th in UTC.
  makeEvent(2, "2027-01-15T04:00:00Z", { title: "Late party", formats: ["party"] }),
  makeEvent(3, "2027-01-16T23:00:00Z", { title: "Paid talk", price: "$5" }),
  makeEvent(4, "2027-02-20T23:00:00Z", { title: "Far away" }),
];

function open(at = "") {
  search = at;
  jest.spyOn(window.history, "replaceState").mockImplementation((_state, _title, url) => {
    search = String(url).split("?")[1] ?? "";
    rerender();
  });
  const page = () => <EventsAgenda events={EVENTS} now={NOW} />;
  const view = render(page());
  rerender = () => act(() => view.rerender(page()));
}
const days = () => screen.queryAllByRole("region").map((day) => day.querySelector("h2")!.textContent);

it("lists events under their Montreal day, with one still running under today", () => {
  open();
  expect(days()).toEqual(["TodayJan 14", "SaturdayJan 16", "SaturdayFeb 20"]);
  const today = within(screen.getAllByRole("region")[0]);
  expect(today.getByText("Still running")).toBeInTheDocument();
  expect(today.getByText("Late party")).toBeInTheDocument();
});

it("counts each day and only offers days that have something", () => {
  open();
  expect(screen.getByRole("button", { name: "Today Jan 14, 2 events" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Fri Jan 15, Nothing yet" })).toBeDisabled();
});

it("keeps the day and the kind in the address, and clears both", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: "Free" }));
  fireEvent.click(screen.getByRole("button", { name: /^Today/ }));
  expect(search).toBe("day=2027-01-14&kind=free");
  expect(days()).toEqual(["TodayJan 14"]);
  expect(screen.getByRole("button", { name: "Sat Jan 16, None" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Show all" }));
  expect(search).toBe("");
  expect(days()).toHaveLength(3);
});

it("reaches a day past the tiles through the calendar", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: "Pick a date" }));
  fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  fireEvent.click(screen.getByRole("button", { name: /February 20, 2027/ }));
  expect(days()).toEqual(["SaturdayFeb 20"]);
  expect(screen.getByRole("button", { name: "Feb 20, pick another date" })).toBeInTheDocument();
});

it("says so when a day is empty, and ignores a day that is over or not real", () => {
  open("day=2027-01-17");
  expect(screen.getByText("Nothing here that day")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show all events" }));
  expect(days()).toHaveLength(3);
});

it.each(["day=2027-01-01", "day=2027-02-31", "day=x&kind=nope"])("shows everything for ?%s", (at) => {
  open(at);
  expect(days()).toHaveLength(3);
});
