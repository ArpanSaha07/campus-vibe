import { signUpOf, turnout } from "@/app/lib/event-text";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CalendarButton from "@/app/components/event-page/CalendarButton";
import SpotNote from "@/app/components/event-page/SpotNote";
import SaveHeart from "@/app/components/event/SaveHeart";
import EventFacts from "@/app/components/event-page/EventFacts";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import InvitePanel from "@/app/components/event/InvitePanel";
import SpotButton from "@/app/components/event/SpotButton";
import EventPeople from "@/app/components/manage/EventPeople";
import { ApiError } from "@/app/lib/api";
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
  remindOfRegistration: jest.fn(),
  cancelRegistrationReminder: jest.fn(),
}));
const mockPreferences = jest.fn();
jest.mock("@/app/lib/profile", () => ({ getNotificationPreferences: () => mockPreferences() }));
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
  api.remindOfRegistration.mockResolvedValue(undefined);
  mockPreferences.mockResolvedValue({ registrationReminders: true });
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

describe("an event with tickets on another site", () => {
  const ticketed = { ...event, price: "$15", ticketUrl: "https://showpass.com/chess", capacity: 1, registered: 1 };

  it("sends people to the ticket page, then asks if they got one", async () => {
    renderWith(<SpotButton event={ticketed} />);
    const link = screen.getByRole("link", { name: "Get tickets, $15" });
    expect(link).toHaveAttribute("href", "https://showpass.com/chess");
    expect(link).toHaveAttribute("target", "_blank");
    expect(api.rsvpToEvent).not.toHaveBeenCalled();

    await userEvent.click(link);
    await userEvent.click(screen.getByRole("button", { name: "Yes, I have it" }));
    expect(api.rsvpToEvent).toHaveBeenCalledWith("5");
    expect(await screen.findByRole("button", { name: "You have a ticket" })).toBeInTheDocument();
  });

  it("goes back to the button after Not yet", async () => {
    renderWith(<SpotButton event={ticketed} />);
    await userEvent.click(screen.getByRole("link", { name: /Get tickets/ }));
    await userEvent.click(screen.getByRole("button", { name: "Not yet" }));
    expect(screen.getByRole("link", { name: /Get tickets/ })).toBeInTheDocument();
    expect(api.rsvpToEvent).not.toHaveBeenCalled();
  });

  it("tells the club these are people who say they have one", () => {
    render(<EventPeople event={ticketed} people={{ going: 2, saved: 5, names: ["Ana", "Ana"] }} />);
    expect(screen.getByText("Say they have a ticket")).toBeInTheDocument();
    expect(screen.getAllByText("Ana")).toHaveLength(2);
    expect(screen.queryByText("Spots left")).not.toBeInTheDocument();
  });
});

describe("a free event with a registration page", () => {
  const registered = { ...event, price: "Free", ticketUrl: "https://forms.gle/chess", capacity: 1, registered: 1 };

  it("opens the page from Save your spot, then asks if they registered", async () => {
    renderWith(<SpotButton event={registered} />);
    const link = screen.getByRole("link", { name: "Save your spot" });
    expect(link).toHaveAttribute("href", "https://forms.gle/chess");
    await userEvent.click(link);
    expect(api.rsvpToEvent).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Yes, I did" }));
    expect(api.rsvpToEvent).toHaveBeenCalledWith("5");
    expect(await screen.findByRole("button", { name: "You're going" })).toBeInTheDocument();
  });

  it("tells the club these are people who say they did", () => {
    render(<EventPeople event={registered} people={{ going: 0, saved: 5, names: [] }} />);
    expect(screen.getByText("Say they registered")).toBeInTheDocument();
    expect(turnout({ going: 1 }, { signUp: signUpOf(registered) })).toBe("1 says they registered");
  });
});

describe("an event with registration dates", () => {
  const hour = 3_600_000;
  const from = (ms: number) => new Date(Date.now() + ms);
  const link = "https://forms.gle/chess";

  const opens = { ...event, registrationOpensAt: from(hour) };

  it("is Remind me until it opens, with or without a page of the club's", async () => {
    const { unmount } = renderWith(<SpotButton event={{ ...opens, ticketUrl: link }} />);
    expect(screen.getByRole("button", { name: /^Remind me/ })).toHaveTextContent(/Opens /);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    unmount();

    renderWith(
      <>
        <SpotButton event={opens} sayWhen={false} />
        <SpotNote event={opens} />
        <SaveHeart event={opens} />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Remind me" }));
    expect(api.remindOfRegistration).toHaveBeenCalledWith("5");
    expect(screen.getByRole("button", { name: "Reminder set" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/We will email you/)).toBeInTheDocument();
    // It saved the event, and letting go of the event lets go of the reminder.
    const heart = screen.getByRole("button", { name: "Save Chess Night" });
    expect(heart).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(heart);
    expect(screen.getByRole("button", { name: "Remind me" })).toBeInTheDocument();
  });

  it("leaves a saved event saved when the reminder is refused", async () => {
    api.getMyEvents.mockResolvedValue([mine(opens, true, false)]);
    api.remindOfRegistration.mockRejectedValue(new Error("500"));
    renderWith(
      <>
        <SpotButton event={opens} sayWhen={false} />
        <SaveHeart event={opens} />
      </>,
    );
    const heart = screen.getByRole("button", { name: "Save Chess Night" });
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "true"));
    await userEvent.click(screen.getByRole("button", { name: "Remind me" }));
    expect(await screen.findByText(/did not go through/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remind me" })).toBeInTheDocument();
    expect(heart).toHaveAttribute("aria-pressed", "true");
  });

  it("says when Settings would stop the email", async () => {
    mockPreferences.mockResolvedValue({ registrationReminders: false });
    api.getMyEvents.mockResolvedValue([{ ...mine(opens, true, false), reminder: true }]);
    renderWith(<SpotNote event={opens} />);
    expect(await screen.findByRole("link", { name: "Turn them on in Settings" })).toHaveAttribute(
      "href",
      "/profile/edit/notifications",
    );
  });

  it("offers the opening for the calendar, and the event once it is open", () => {
    const { unmount } = render(<CalendarButton event={opens} />);
    const link = screen.getByRole("link", { name: "Add opening to Google Calendar" });
    expect(link.getAttribute("href")).toContain("text=Registration%20opens%3A%20Chess%20Night");
    unmount();
    render(<CalendarButton event={{ ...opens, registrationOpensAt: from(-hour) }} />);
    expect(screen.getByRole("link", { name: "Add to Google Calendar" })).toBeInTheDocument();
  });

  const over = { ...event, registrationClosesAt: from(-hour) };
  const already = "Already registered? Set as going";

  it.each([undefined, link])("closes it, but lets whoever registered in time say so (%s)", async (ticketUrl) => {
    renderWith(<SpotButton event={{ ...over, ticketUrl }} />);
    expect(screen.getByRole("button", { name: "Registration is closed" })).toBeDisabled();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: already }));
    expect(api.rsvpToEvent).toHaveBeenCalledWith("5");
    expect(screen.getByRole("button", { name: "You're going" })).toHaveAttribute("aria-pressed", "true");
  });

  it("asks about a ticket when tickets were sold, and nothing when the event is full or over", () => {
    const { unmount } = renderWith(<SpotButton event={{ ...over, ticketUrl: link, price: "$10" }} />);
    expect(screen.getByRole("button", { name: "Already have a ticket? Set as going" })).toBeInTheDocument();
    unmount();
    const full = renderWith(<SpotButton event={{ ...over, capacity: 2, registered: 2 }} />);
    expect(screen.getByRole("button", { name: "Event is full" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: already })).not.toBeInTheDocument();
    full.unmount();
    renderWith(<SpotButton event={{ ...over, endTime: from(-hour) }} />);
    expect(screen.getByRole("button", { name: "This event is over" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: already })).not.toBeInTheDocument();
  });
});

it("says why the server refused a spot", async () => {
  api.rsvpToEvent.mockRejectedValue(new ApiError(400, JSON.stringify({ message: "This event is full." })));
  renderWith(<SpotButton event={event} />);
  await userEvent.click(screen.getByRole("button", { name: "Save your spot" }));
  expect(await screen.findByText("This event is full.")).toBeInTheDocument();
});
