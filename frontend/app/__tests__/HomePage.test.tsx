import { act, render, screen, within } from "@testing-library/react";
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
  it("opens on this week and narrows on a tap", async () => {
    renderFeed(<HomeFeed events={[thursday, saturday, nextMonth]} now={NOW} />);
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

  it("shows what is next in a week with nothing on", () => {
    renderFeed(<HomeFeed events={[nextMonth]} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Coming up next" })).toBeInTheDocument();
    expect(titles()).toEqual(["Gala"]);
  });

  it("offers the way back when a filter finds nothing", async () => {
    renderFeed(<HomeFeed events={[thursday]} now={NOW} />);
    await userEvent.click(chip("Tonight"));
    expect(screen.getByText("Nothing left tonight.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show this week" }));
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
  const promoted = makeEvent(4, "2099-09-20T16:00:00Z", { title: "Neon Frost", promoted: true });

  it("opens on the promoted event and changes only when a tile is picked", async () => {
    render(<HomeHero events={[thursday, promoted]} />);
    expect(screen.getByRole("heading")).toHaveTextContent("Neon Frost");

    await userEvent.click(screen.getByRole("button", { name: /Bake Sale/ }));
    expect(screen.getByRole("heading")).toHaveTextContent("Bake Sale");
    expect(screen.getByRole("link", { name: "Bake Sale" })).toHaveAttribute("href", "/events/1");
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
