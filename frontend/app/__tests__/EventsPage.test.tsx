import { render, screen } from "@testing-library/react";
import DiscoverEvents from "@/app/(main)/events/page";
import EventPage, { generateMetadata } from "@/app/(main)/events/[eventId]/page";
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
jest.mock("@/app/components/event-page/HomepageCheckbox", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event-page/OrganizerCard", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event-page/MoreThatWeek", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event/SpotButton", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event-page/SpotNote", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/lib/event", () => ({
  ...jest.requireActual("@/app/lib/event"),
  getEvent: jest.fn(),
}));

const mockFetch = jest.mocked(apiFetch);

it("permanently redirects numeric links before rendering", async () => {
  const { getEvent } = jest.requireMock("@/app/lib/event");
  getEvent.mockResolvedValue(makeEvent(26, "2099-01-10T23:00:00Z"));
  await expect(EventPage({ params: Promise.resolve({ eventId: "26" }) }))
    .rejects.toMatchObject({ digest: "NEXT_REDIRECT;replace;/events/event-26-abc123;308;" });
});

it("uses the stored slug as canonical even after a rename", async () => {
  const { getEvent } = jest.requireMock("@/app/lib/event");
  getEvent.mockResolvedValue(makeEvent(26, "2099-01-10T23:00:00Z", { title: "New title" }));
  const metadata = await generateMetadata({ params: Promise.resolve({ eventId: "26" }) });
  expect(metadata.alternates).toEqual({ canonical: "https://www.campusvibe-mcgill.com/events/event-26-abc123" });
});

it("returns a real not-found outcome for unknown slugs", async () => {
  const { getEvent } = jest.requireMock("@/app/lib/event");
  getEvent.mockResolvedValue(null);
  await expect(EventPage({ params: Promise.resolve({ eventId: "missing-abc123" }) }))
    .rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});

it("does not disguise an unavailable backend as a redirect or missing event", async () => {
  const { getEvent } = jest.requireMock("@/app/lib/event");
  getEvent.mockRejectedValue(new Error("Unavailable"));
  await expect(EventPage({ params: Promise.resolve({ eventId: "26" }) })).rejects.toThrow("Unavailable");
  await expect(generateMetadata({ params: Promise.resolve({ eventId: "26" }) })).rejects.toThrow("Unavailable");
});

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
    await EventPage({ params: Promise.resolve({ eventId: "event-5-abc123" }) } as Parameters<typeof EventPage>[0]),
  );
  expect(screen.getAllByRole("link", { name: /Google Calendar/ })).toHaveLength(2);
  expect(container.querySelector('a[href*="instagram.com"]')).toBeNull();
});
