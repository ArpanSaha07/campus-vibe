import { render, screen } from "@testing-library/react";
import MyEventsList from "@/app/components/my-events/MyEventsList";
import { makeEvent } from "@/app/test-utils/fixtures";

jest.mock("@/app/hooks/useEventFlag", () => ({
  useEventFlag: () => ({ on: true, toggle: jest.fn(), error: "", clearError: jest.fn() }),
}));

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const mine = (id: number, days: number, going = true) => ({
  event: makeEvent(id, inDays(days)),
  going,
  saved: !going,
});

it("opens Going with the next event as a banner and lists the rest", () => {
  render(<MyEventsList tab="going" events={[mine(1, 3), mine(2, 5)]} />);
  expect(screen.getByRole("heading", { level: 2, name: "Event 1" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: "Event 2" })).toBeInTheDocument();
});

it("lists saved events with a heart to take them off", () => {
  render(<MyEventsList tab="saved" events={[mine(1, 3, false)]} />);
  expect(screen.getByRole("heading", { level: 3, name: "Event 1" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save Event 1" })).toBeInTheDocument();
});

it("offers no calendar for a past event, only what it was to you", () => {
  render(<MyEventsList tab="past" events={[mine(1, -3), mine(2, -4, false)]} />);
  expect(screen.getByText("Had a spot")).toBeInTheDocument();
  expect(screen.getByText("Saved")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Google Calendar/ })).not.toBeInTheDocument();
});
