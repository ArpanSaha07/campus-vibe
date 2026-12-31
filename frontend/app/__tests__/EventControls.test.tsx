import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EventFacts from "@/app/components/event-page/EventFacts";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import InvitePanel from "@/app/components/event/InvitePanel";
import SpotButton from "@/app/components/event/SpotButton";
import * as eventApi from "@/app/lib/event";
import { MyEventsProvider } from "@/app/lib/my-events-context";
import { makeEvent } from "@/app/test-utils/fixtures";
import type { EventInstance, MyEvent } from "@/app/types";

jest.mock("@/app/lib/event", () => ({
  getMyEvents: jest.fn(),
  saveEvent: jest.fn(),
  unsaveEvent: jest.fn(),
  rsvpToEvent: jest.fn(),
  cancelRsvp: jest.fn(),
}));
const api = eventApi as jest.Mocked<typeof eventApi>;

let authenticated = true;
jest.mock("@/app/lib/auth-context", () => ({
  useAuth: () => ({ isAuthenticated: authenticated, loading: false }),
}));
const mockOpenAuth = jest.fn();
jest.mock("@/app/lib/auth-modal-context", () => ({
  useAuthModal: () => ({ openAuth: mockOpenAuth }),
}));

const HOUR = 3_600_000;
const soon = new Date(Date.now() + 24 * HOUR).toISOString();
const event = makeEvent(5, soon, { title: "Chess Night" });
const mine = (e: EventInstance, saved: boolean, going: boolean) => ({ event: e, saved, going }) as MyEvent;

const renderWith = (ui: React.ReactElement) => render(<MyEventsProvider>{ui}</MyEventsProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  authenticated = true;
  api.getMyEvents.mockResolvedValue([]);
  api.saveEvent.mockResolvedValue(undefined);
  api.unsaveEvent.mockResolvedValue(undefined);
  api.rsvpToEvent.mockResolvedValue(undefined);
  api.cancelRsvp.mockResolvedValue(undefined);
});

describe("an imported event that names no price", () => {
  const unpriced = { ...event, price: "" };

  it("has no price on its card, rather than an empty box", () => {
    renderWith(<EventPhotoCard event={unpriced} />);
    screen.getAllByRole("listitem").forEach((item) => expect(item).not.toBeEmptyDOMElement());
  });

  it("says so on its page", () => {
    render(<EventFacts event={unpriced} />);
    expect(screen.getByText("Not listed")).toBeInTheDocument();
  });
});

describe("the heart on an event card", () => {
  const heart = () => screen.getByRole("button", { name: "Save Chess Night" });

  it("starts lit for an event already saved, and takes it back", async () => {
    api.getMyEvents.mockResolvedValue([mine(event, true, false)]);
    renderWith(<EventPhotoCard event={event} />);
    await waitFor(() => expect(heart()).toHaveAttribute("aria-pressed", "true"));

    await userEvent.click(heart());
    expect(api.unsaveEvent).toHaveBeenCalledWith("5");
    expect(heart()).toHaveAttribute("aria-pressed", "false");
  });

  it("goes back and says so when the server refuses", async () => {
    api.saveEvent.mockRejectedValue(new Error("500"));
    renderWith(<EventPhotoCard event={event} />);
    await userEvent.click(heart());

    expect(await screen.findByText(/did not go through/)).toBeInTheDocument();
    expect(heart()).toHaveAttribute("aria-pressed", "false");
  });

  it("asks a guest to sign up, then saves without a second click", async () => {
    authenticated = false;
    renderWith(<EventPhotoCard event={event} />);
    await userEvent.click(heart());

    expect(api.saveEvent).not.toHaveBeenCalled();
    const [title, { onSignedIn }] = mockOpenAuth.mock.calls[0];
    expect(title).toBe("Sign up to save Chess Night");
    await act(async () => onSignedIn());
    expect(api.saveEvent).toHaveBeenCalledWith("5");
  });

  it("is not nested in the card's link", () => {
    renderWith(<EventPhotoCard event={event} />);
    expect(screen.getByRole("link", { name: "Chess Night" })).toHaveAttribute("href", "/events/event-5-abc123");
    expect(heart().closest("a")).toBeNull();
  });
});

describe("SpotButton", () => {
  it("takes a spot and gives it back", async () => {
    renderWith(<SpotButton event={event} note="3 of 10 spots left" />);
    await userEvent.click(screen.getByRole("button", { name: /Save your spot/ }));
    expect(api.rsvpToEvent).toHaveBeenCalledWith("5");

    await userEvent.click(screen.getByRole("button", { name: /You're going/ }));
    expect(api.cancelRsvp).toHaveBeenCalledWith("5");
  });

  it("closes a full event to newcomers but lets someone going leave", async () => {
    const full = makeEvent(6, soon, { capacity: 10, registered: 10 });
    const { unmount } = renderWith(<SpotButton event={full} />);
    expect(screen.getByRole("button", { name: "Event is full" })).toBeDisabled();
    unmount();

    api.getMyEvents.mockResolvedValue([mine(full, false, true)]);
    renderWith(<SpotButton event={full} />);
    expect(await screen.findByRole("button", { name: "You're going" })).toBeEnabled();
  });

  it("is off once the event is over", () => {
    renderWith(<SpotButton event={makeEvent(7, "2020-01-01T00:00:00Z")} />);
    expect(screen.getByRole("button", { name: "This event is over" })).toBeDisabled();
  });
});

describe("InvitePanel", () => {
  it("writes a WhatsApp message with the event and its link", () => {
    render(<InvitePanel event={event} />);
    const href = screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")!;
    const text = new URL(href).searchParams.get("text");
    expect(text).toContain("Come to Chess Night with me!");
    expect(text).toContain(`${window.location.origin}/events/event-5-abc123`);
  });

  it("copies the link, and says when it cannot", async () => {
    const user = userEvent.setup();
    const write = jest.spyOn(navigator.clipboard, "writeText").mockResolvedValueOnce(undefined);
    render(<InvitePanel event={event} />);
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(write).toHaveBeenCalledWith(`${window.location.origin}/events/event-5-abc123`);
    expect(screen.getByRole("status")).toHaveTextContent("Link copied.");

    write.mockRejectedValueOnce(new Error("denied"));
    await user.click(screen.getByRole("button", { name: "Copied" }));
    expect(screen.getByRole("status")).toHaveTextContent("could not copy");
  });

  it("copies for Instagram where there is no share sheet", async () => {
    const user = userEvent.setup();
    render(<InvitePanel event={event} />);
    await user.click(screen.getByRole("button", { name: "Instagram" }));
    expect(screen.getByRole("status")).toHaveTextContent("Paste it in an Instagram message");
  });
});
