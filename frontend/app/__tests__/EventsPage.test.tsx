import { render, screen } from "@testing-library/react";
import DiscoverEvents from "@/app/(main)/events/page";
import EventPage from "@/app/(main)/events/[eventId]/page";
import { apiFetch } from "@/app/lib/api";
import { makeEvent } from "@/app/test-utils/fixtures";

jest.mock("@/app/lib/api", () => ({
  ...jest.requireActual("@/app/lib/api"),
  apiFetch: jest.fn(),
}));
jest.mock("@/app/components/event/EventGrid", () => ({
  __esModule: true,
  default: ({ events }: { events: unknown[] }) => <p>{events.length} events</p>,
}));
// Each has its own test, and needs providers this one does not.
jest.mock("@/app/components/event-page/EventHero", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event-page/EventManageLink", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event-page/OrganizerCard", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event-page/MoreThatWeek", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event/SpotButton", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/lib/event", () => ({
  ...jest.requireActual("@/app/lib/event"),
  getEvent: jest.fn(),
}));

const mockFetch = jest.mocked(apiFetch);

it("lists only events that have not ended", async () => {
  mockFetch.mockResolvedValue([]);
  render(await DiscoverEvents({ searchParams: Promise.resolve({}) }));
  expect(mockFetch).toHaveBeenCalledWith("/api/v1/events?upcoming=true", expect.anything());
  expect(screen.getByText("Nothing coming up yet")).toBeInTheDocument();
});

it("never links an imported event to Instagram", async () => {
  const { getEvent } = jest.requireMock("@/app/lib/event");
  getEvent.mockResolvedValue(
    makeEvent(5, "2099-01-10T23:00:00Z", { sourceUrl: "https://www.instagram.com/p/abc/" }),
  );
  mockFetch.mockResolvedValue([]);
  const { container } = render(
    await EventPage({ params: Promise.resolve({ eventId: "5" }) } as Parameters<typeof EventPage>[0]),
  );
  expect(screen.getAllByRole("link", { name: /Google Calendar/ })).toHaveLength(2);
  expect(container.querySelector('a[href*="instagram.com"]')).toBeNull();
});
