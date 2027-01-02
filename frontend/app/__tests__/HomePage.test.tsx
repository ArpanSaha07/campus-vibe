import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import HomeFeed from "@/app/components/home/HomeFeed";
import { HomeFilterProvider } from "@/app/components/home/HomeFilter";
import HomeHero from "@/app/components/home/HomeHero";
import IntentTiles from "@/app/components/home/IntentTiles";
import PlannerBanner from "@/app/components/home/PlannerBanner";
import { getProfile } from "@/app/lib/profile";
import { PLANNER_PROMPT_KEY } from "@/app/lib/planner";
import { makeEvent } from "@/app/test-utils/fixtures";
import type { UserProfile } from "@/app/types";

const mockPush = jest.fn();
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush, refresh: mockRefresh }) }));
let authenticated = false;
jest.mock("@/app/lib/auth-context", () => ({
  useAuth: () => ({ isAuthenticated: authenticated, loading: false }),
}));
const mockOpenAuth = jest.fn();
jest.mock("@/app/lib/auth-modal-context", () => ({
  useAuthModal: () => ({ openAuth: mockOpenAuth }),
}));
jest.mock("@/app/lib/my-events-context", () => ({
  useMyEvents: () => ({
    flagsOf: () => ({ saved: false, going: false }),
    setFlag: jest.fn(),
    refresh: jest.fn(),
  }),
}));
jest.mock("@/app/lib/profile", () => ({ getProfile: jest.fn() }));

// Wednesday 16 September 2026, noon in Montreal.
const NOW = Date.parse("2026-09-16T16:00:00Z");
const thursday = makeEvent(1, "2026-09-17T16:00:00Z", { title: "Bake Sale", topics: ["baking"] });
const saturday = makeEvent(2, "2026-09-19T16:00:00Z", { title: "Big Hike", topics: ["hiking"], price: "$5" });
const nextMonth = makeEvent(3, "2026-10-19T16:00:00Z", { title: "Gala", price: "$50" });

let reachEnd: () => void;
beforeAll(() => {
  window.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      reachEnd = () => callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

const renderFeed = (feed: ReactElement) =>
  render(
    <HomeFilterProvider>
      <IntentTiles />
      {feed}
    </HomeFilterProvider>,
  );

const titles = () =>
  within(screen.getByRole("region")).queryAllByRole("article").map((a) => within(a).getByRole("heading").textContent);
const chip = (name: string) =>
  within(screen.getByRole("group", { name: "Filter events" })).getByRole("button", { name });

beforeEach(() => {
  jest.clearAllMocks();
  authenticated = false;
  sessionStorage.clear();
});

describe("HomeFeed", () => {
  it("opens on the featured events, in the order they come", () => {
    renderFeed(<HomeFeed events={[nextMonth, thursday]} now={NOW} />);
    expect(screen.getByRole("heading", { name: "What's your vibe?" })).toBeInTheDocument();
    expect(chip("Featured")).toHaveAttribute("aria-pressed", "true");
    expect(titles()).toEqual(["Gala", "Bake Sale"]);
  });

  it("keeps This week to this week, and narrows on a tap", async () => {
    renderFeed(<HomeFeed events={[thursday, saturday, nextMonth]} now={NOW} />);
    await userEvent.click(chip("This week"));
    expect(screen.getByRole("heading", { name: "Up this week" })).toBeInTheDocument();
    expect(titles()).toEqual(["Bake Sale", "Big Hike"]);

    await userEvent.click(chip("Weekend"));
    expect(screen.getByRole("heading", { name: "This weekend" })).toBeInTheDocument();
    expect(titles()).toEqual(["Big Hike"]);
  });

  it("filters from the phone's floor tiles too", async () => {
    renderFeed(<HomeFeed events={[thursday, saturday]} now={NOW} />);
    await userEvent.click(screen.getByRole("button", { name: /Eat free/ }));
    expect(titles()).toEqual(["Bake Sale"]);
  });

  it("adds the rest as a phone scrolls, under Featured only", async () => {
    const events = Array.from({ length: 13 }, (_, i) => makeEvent(i + 10, "2026-09-17T16:00:00Z"));
    renderFeed(<HomeFeed events={events} now={NOW} />);
    expect(titles()).toHaveLength(5);
    act(() => reachEnd());
    expect(titles()).toHaveLength(10);
    act(() => reachEnd());
    expect(titles()).toEqual(events.map((event) => event.title));

    await userEvent.click(chip("This week"));
    expect(titles()).toHaveLength(5);
  });

  it("offers the way back when a filter finds nothing", async () => {
    renderFeed(<HomeFeed events={[thursday]} now={NOW} />);
    await userEvent.click(chip("Tonight"));
    expect(screen.getByText("Nothing left tonight.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show featured" }));
    expect(titles()).toEqual(["Bake Sale"]);
  });

  it("offers For you only to a student with interests", async () => {
    const { unmount } = renderFeed(<HomeFeed events={[thursday, saturday]} now={NOW} />);
    expect(screen.queryByRole("button", { name: "For you" })).not.toBeInTheDocument();
    unmount();

    authenticated = true;
    (getProfile as jest.Mock).mockResolvedValue({ interests: ["hiking"] } as UserProfile);
    renderFeed(<HomeFeed events={[thursday, saturday]} now={NOW} />);
    await userEvent.click(await screen.findByRole("button", { name: "For you" }));
    expect(titles()).toEqual(["Big Hike"]);
  });
});

describe("the phone's floor tiles", () => {
  it("stay when the events could not be loaded, with a way to try again", async () => {
    renderFeed(<HomeFeed events={[]} now={NOW} failed />);
    expect(screen.getByRole("button", { name: /Go out/ })).toBeInTheDocument();
    expect(screen.getByText("Events did not load")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("keep a choice made before the events arrive", async () => {
    const page = (feed: ReactElement | null) => (
      <HomeFilterProvider>
        <IntentTiles />
        {feed}
      </HomeFilterProvider>
    );
    const { rerender } = render(page(null));
    await userEvent.click(screen.getByRole("button", { name: /Eat free/ }));
    rerender(page(<HomeFeed events={[thursday, saturday]} now={NOW} />));
    expect(titles()).toEqual(["Bake Sale"]);
  });
});

describe("HomeHero", () => {
  // jsdom has no PointerEvent, and without one the events lose their coordinates.
  beforeAll(() => {
    window.PointerEvent ??= class extends MouseEvent {
      pointerId: number;
      pointerType: string;
      isPrimary: boolean;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? "";
        this.isPrimary = init.isPrimary ?? false;
      }
    } as unknown as typeof PointerEvent;
  });

  const promoted = makeEvent(4, "2099-09-20T16:00:00Z", { title: "Neon Frost", promoted: true });

  const dot = (name: string) => screen.getByRole("button", { name: `Show ${name}` });
  const shown = () =>
    screen.getAllByRole("button", { name: /^Show / }).findIndex((b) => b.getAttribute("aria-current") === "true");
  const swipe = (from: number, to: number) => {
    const link = screen.getByRole("link", { name: "Bake Sale" });
    fireEvent.pointerDown(link, { clientX: from, pointerId: 1, isPrimary: true, button: 0 });
    fireEvent.pointerMove(link, { clientX: to, pointerId: 1 });
    fireEvent.pointerUp(link, { clientX: to, pointerId: 1 });
    return fireEvent.click(link);
  };

  afterEach(() => jest.useRealTimers());

  it("opens on the promoted event and moves on by itself, back to the start", () => {
    jest.useFakeTimers();
    render(<HomeHero events={[thursday, promoted]} />);
    expect(shown()).toBe(1);
    expect(screen.getByRole("group", { name: "1 of 2" })).toHaveAttribute("inert");

    act(() => jest.advanceTimersByTime(5000));
    expect(shown()).toBe(0);
    act(() => jest.advanceTimersByTime(5000));
    expect(shown()).toBe(1);
  });

  it("waits while a mouse is over it", () => {
    jest.useFakeTimers();
    render(<HomeHero events={[thursday, saturday]} />);
    const banner = screen.getByRole("region", { name: "Featured events" });
    fireEvent.pointerEnter(banner, { pointerType: "mouse" });
    act(() => jest.advanceTimersByTime(20000));
    expect(shown()).toBe(0);
    fireEvent.pointerLeave(banner, { pointerType: "mouse" });
    act(() => jest.advanceTimersByTime(5000));
    expect(shown()).toBe(1);
  });

  it("changes by dot and by swipe, and a swipe does not open the event", async () => {
    render(<HomeHero events={[thursday, saturday]} />);
    await userEvent.click(dot("Big Hike"));
    expect(shown()).toBe(1);
    await userEvent.click(dot("Bake Sale"));

    // fireEvent answers false when the click was cancelled.
    expect(swipe(300, 100)).toBe(false);
    expect(shown()).toBe(1);
    swipe(300, 100);
    expect(shown()).toBe(1); // Nothing past the last one.
    swipe(100, 300);
    expect(shown()).toBe(0);
    swipe(100, 130);
    expect(shown()).toBe(0); // Too short to count.
  });

  it("has no dots with one event", () => {
    render(<HomeHero events={[thursday]} />);
    expect(screen.queryByRole("button", { name: /^Show / })).not.toBeInTheDocument();
  });

  it("is absent with no events", () => {
    const { container } = render(<HomeHero events={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PlannerBanner", () => {
  it("takes a signed-in student to the planner with the question asked", async () => {
    authenticated = true;
    render(<PlannerBanner />);
    await userEvent.type(screen.getByRole("textbox"), "Free Friday?{Enter}");
    expect(mockPush).toHaveBeenCalledWith("/planner?prompt=Free%20Friday%3F");
  });

  it("keeps a guest's question while they sign up, then goes on", async () => {
    render(<PlannerBanner />);
    await userEvent.click(screen.getByRole("button", { name: "Sunday, outdoors" }));
    expect(mockPush).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(PLANNER_PROMPT_KEY)).toBe("Find something outdoors this Sunday");

    act(() => mockOpenAuth.mock.calls[0][1].onSignedIn());
    expect(mockPush).toHaveBeenCalledWith(expect.stringMatching(/^\/planner\?prompt=Find/));
    expect(sessionStorage.getItem(PLANNER_PROMPT_KEY)).toBeNull();
  });
});
