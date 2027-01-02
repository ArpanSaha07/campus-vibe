import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssistantMessage from "@/app/components/planner/AssistantMessage";
import { toClub, toEventInstance } from "@/app/lib/adapters";
import type { ApiClub, ApiEvent, PlannerMessage, PlannerPick } from "@/app/types";

// The card's own parts have their own tests; here it is what an answer shows.
jest.mock("@/app/components/planner/PickCard", () => ({
  __esModule: true,
  default: ({ pick }: { pick: PlannerPick }) => (
    <div data-testid={`${pick.kind}-card`}>
      {pick.kind === "event" ? pick.event.title : pick.club.name}: {pick.reason}
    </div>
  ),
}));
jest.mock("@/app/components/planner/TakeAllButton", () => ({
  __esModule: true,
  default: () => <button type="button">Take all</button>,
}));

const event = (id: number, title: string, dateTime: string) =>
  toEventInstance({
    id,
    title,
    description: null,
    dateTime,
    endTime: new Date(new Date(dateTime).getTime() + 2 * 60 * 60 * 1000).toISOString(),
    createdAt: "2026-09-01T00:00:00Z",
    location: "Lower Field",
    price: "Free",
    organizerId: "ssmu",
    organizerName: "SSMU Events",
    followers: 0,
    images: [],
    promoted: false,
    capacity: null,
    registered: 0,
    topics: [],
    formats: [],
    sourceUrl: null,
    room: null,
    address: null,
    directions: null,
    goodToKnow: [],
    ticketUrl: null,
    registrationOpensAt: null,
    registrationClosesAt: null,
    placeId: null,
    seriesId: null,
    repeats: null,
    slug: "event-abc123",
  } satisfies ApiEvent);

const club = (id: string, name: string) =>
  toClub({
    id,
    name,
    description: null,
    followers: 0,
    logo: null,
    socialLinks: null,
    featured: false,
    images: [],
    createdAt: "2026-09-01T00:00:00Z",
    category: null,
    interests: [],
  } satisfies ApiClub);

const eventsAnswer: PlannerMessage = {
  id: "m-1",
  role: "assistant",
  content: "Here's a weekend that mixes both.",
  status: "complete",
  picks: [
    { kind: "event", reason: "matches your AI interest.", event: event(1, "AI Hack Night", "2026-09-18T22:00:00") },
    { kind: "event", reason: "is the music pick.", event: event(2, "Frosh Week Rave", "2026-09-19T21:00:00") },
  ],
  actions: [],
};

const clubsAnswer: PlannerMessage = {
  id: "m-2",
  role: "assistant",
  content: "These three welcome beginners.",
  status: "complete",
  picks: [
    { kind: "club", reason: "runs photo walks.", club: club("photo-soc", "Photography Society") },
    { kind: "club", reason: "screens films weekly.", club: club("film-soc", "Film Society") },
  ],
  actions: [],
};

const actionsAnswer: PlannerMessage = {
  id: "m-3",
  role: "assistant",
  content: "Done.",
  status: "complete",
  picks: [],
  actions: [
    { type: "follow", targetKind: "club", id: "chess-club", name: "Chess Club", outcome: "done" },
    { type: "rsvp", targetKind: "event", id: "9", name: "Old simul", outcome: "ended" },
    {
      type: "calendar",
      targetKind: "event",
      id: "1",
      name: "AI Hack Night",
      outcome: "offered",
      event: event(1, "AI Hack Night", "2026-09-18T22:00:00"),
    },
  ],
};

describe("AssistantMessage", () => {
  it("renders an events answer as the intro and a card per pick with its reason", () => {
    render(<AssistantMessage message={eventsAnswer} onFollowUp={() => {}} />);

    expect(screen.getByText("Here's a weekend that mixes both.")).toBeInTheDocument();
    expect(screen.getAllByRole("list", { name: /^Recommended/ })).toHaveLength(1);
    const row = screen.getByRole("list", { name: "Recommended events" });
    expect(within(row).getAllByTestId("event-card")).toHaveLength(2);
    expect(screen.queryByTestId("club-card")).not.toBeInTheDocument();

    expect(within(row).getByText("AI Hack Night: matches your AI interest.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Take all" })).toBeInTheDocument();
  });

  it("renders a clubs answer as club cards with club follow-ups", () => {
    render(<AssistantMessage message={clubsAnswer} onFollowUp={() => {}} />);

    const row = screen.getByRole("list", { name: "Recommended clubs" });
    expect(within(row).getAllByTestId("club-card")).toHaveLength(2);

    const followUps = within(screen.getByRole("list", { name: "Follow-up prompts" })).getAllByRole("button");
    expect(followUps.map((b) => b.textContent)).toEqual(["Upcoming events from these clubs", "Clubs like these"]);
  });

  it("offers the event follow-ups under an events answer and sends the one tapped", async () => {
    const onFollowUp = jest.fn();
    render(<AssistantMessage message={eventsAnswer} onFollowUp={onFollowUp} />);

    const followUps = within(screen.getByRole("list", { name: "Follow-up prompts" })).getAllByRole("button");
    expect(followUps.map((b) => b.textContent)).toEqual([
      "Make it free",
      "Something calmer",
      "Swap the first",
    ]);

    await userEvent.click(followUps[0]);
    expect(onFollowUp).toHaveBeenCalledWith("Make it free");
  });

  it("shows no card row and no follow-ups for an answer without picks", () => {
    render(
      <AssistantMessage message={{ ...eventsAnswer, picks: [], content: "Nothing fits that yet." }} onFollowUp={() => {}} />,
    );
    expect(screen.queryByRole("list", { name: /^Recommended/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Follow-up prompts" })).not.toBeInTheDocument();
  });

  it("holds follow-ups back until the reply is complete", () => {
    render(<AssistantMessage message={{ ...eventsAnswer, status: "streaming" }} onFollowUp={() => {}} />);
    expect(screen.queryByRole("list", { name: "Follow-up prompts" })).not.toBeInTheDocument();
  });

  it("explains a failed reply and offers to try again", async () => {
    const onRetry = jest.fn();
    render(
      <AssistantMessage
        message={{ ...eventsAnswer, picks: [], content: "", status: "failed", error: "The planner is unavailable right now." }}
        onFollowUp={() => {}}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("The planner is unavailable right now.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("lists what the agent did, links what changed, and offers the calendar template link", () => {
    render(<AssistantMessage message={actionsAnswer} onFollowUp={jest.fn()} />);

    const list = screen.getByRole("list", { name: "What the planner did" });
    expect(list).toHaveTextContent("Followed Chess Club");
    expect(screen.getByRole("link", { name: "Followed Chess Club" })).toHaveAttribute("href", "/clubs/chess-club");
    expect(list).toHaveTextContent("Old simul has already ended");
    expect(screen.queryByRole("link", { name: /Old simul/ })).toBeNull();
    const calendar = screen.getByRole("link", { name: "Add AI Hack Night to Google Calendar" });
    expect(calendar.getAttribute("href")).toContain("calendar.google.com");
  });

  it("shows what the agent is doing while no text has streamed", () => {
    render(
      <AssistantMessage
        message={{ ...actionsAnswer, content: "", status: "streaming", actions: [], activity: "Following clubs…" }}
        onFollowUp={jest.fn()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Following clubs…");
  });
});
