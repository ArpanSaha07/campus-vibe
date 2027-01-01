import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MyCalendarPage from "@/app/(protected)/my-calendar/page";
import { getMyEvents } from "@/app/lib/event";
import { makeEvent } from "@/app/test-utils/fixtures";

const replace = jest.fn();
let query = "month=2099-01";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(query),
}));
jest.mock("@/app/lib/event", () => ({ getMyEvents: jest.fn() }));
const mockMine = jest.mocked(getMyEvents);

const on = (id: number, title: string, going: boolean, saved: boolean) => ({
  event: makeEvent(id, "2099-01-15T23:00:00Z", { title }),
  going,
  saved,
});

beforeEach(() => {
  replace.mockClear();
  query = "month=2099-01";
});

it("shows the events someone is going to, and not the ones they only saved", async () => {
  mockMine.mockResolvedValue([
    on(1, "Neon Frost", true, false),
    on(2, "Improv Night", true, true),
    on(3, "Only saved", false, true),
  ]);
  render(<MyCalendarPage />);
  const day = await screen.findByRole("button", { name: "Thursday, January 15: Neon Frost, Improv Night" });
  expect(screen.queryByText("Only saved")).not.toBeInTheDocument();

  await userEvent.click(day);
  const sheet = within(screen.getByRole("dialog", { name: "Thursday, Jan 15" }));
  expect(sheet.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/events/event-1-abc123",
    "/events/event-2-abc123",
  ]);
  expect(sheet.getAllByText("6 PM")).toHaveLength(2);
  expect(sheet.getAllByText("SSMU Events, Lower Field")).toHaveLength(2);
});

it("turns the month, across a year too, and comes back to today", async () => {
  mockMine.mockResolvedValue([on(1, "Neon Frost", true, false)]);
  render(<MyCalendarPage />);
  expect(await screen.findByRole("heading", { name: "January 2099" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Previous month" }));
  expect(replace).toHaveBeenLastCalledWith("/my-calendar?month=2098-12", { scroll: false });
  await userEvent.click(screen.getByRole("button", { name: "Next month" }));
  expect(replace).toHaveBeenLastCalledWith("/my-calendar?month=2099-02", { scroll: false });
  await userEvent.click(screen.getByRole("button", { name: "Today" }));
  expect(replace).toHaveBeenLastCalledWith("/my-calendar", { scroll: false });
});

it("opens on this month when the address names none that exists", async () => {
  query = "month=2099-13";
  mockMine.mockResolvedValue([]);
  render(<MyCalendarPage />);
  const now = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "America/Toronto",
  });
  expect(await screen.findByRole("heading", { name: now })).toBeInTheDocument();
});

it("says how to fill an empty calendar, and when it could not load", async () => {
  mockMine.mockResolvedValue([on(3, "Only saved", false, true)]);
  const { unmount } = render(<MyCalendarPage />);
  expect(await screen.findByRole("link", { name: "Find events" })).toHaveAttribute("href", "/events");
  unmount();

  jest.spyOn(console, "error").mockImplementation(() => {});
  mockMine.mockRejectedValue(new Error("offline"));
  render(<MyCalendarPage />);
  expect(await screen.findByText("Your calendar didn't load")).toBeInTheDocument();
});
