import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ClubDirectory from "@/app/components/clubs-page/ClubDirectory";
import { groupClubs } from "@/app/lib/club-directory";
import { FollowedClubsProvider } from "@/app/lib/followed-clubs-context";
import { makeClub } from "@/app/test-utils/fixtures";
import type { ClubCategory } from "@/app/types";

const mockGetMyClubs = jest.fn();
const mockFollowClub = jest.fn();
const mockUnfollowClub = jest.fn();
jest.mock("@/app/lib/club", () => ({
  getMyClubs: () => mockGetMyClubs(),
  followClub: (id: string) => mockFollowClub(id),
  unfollowClub: (id: string) => mockUnfollowClub(id),
}));
let authenticated = true;
jest.mock("@/app/lib/auth-context", () => ({
  useAuth: () => ({ user: null, isAuthenticated: authenticated, loading: false }),
}));
const mockOpenAuth = jest.fn();
jest.mock("@/app/lib/auth-modal-context", () => ({
  useAuthModal: () => ({ openAuth: mockOpenAuth }),
}));
jest.mock("@/app/hooks/useCanManageClub", () => ({ useCanManageClub: () => false }));

const categories = [
  { slug: "sports", label: "Sports Clubs" },
  { slug: "arts", label: "Arts Clubs" },
] as ClubCategory[];
const clubs = [
  ...["Archery", "Badminton", "Climbing", "Diving", "Ski"].map((n) => makeClub(n.toLowerCase(), `${n} Club`, "sports")),
  makeClub("drama", "Drama Troupe", "arts"),
];

const renderDirectory = () =>
  render(
    <FollowedClubsProvider>
      <ClubDirectory sections={groupClubs(clubs, categories)} />
    </FollowedClubsProvider>,
  );
const shown = () => screen.getAllByRole("article").map((a) => within(a).getByRole("heading").textContent);

beforeEach(() => {
  jest.clearAllMocks();
  authenticated = true;
  mockGetMyClubs.mockResolvedValue([]);
  mockFollowClub.mockResolvedValue(undefined);
  mockUnfollowClub.mockResolvedValue(undefined);
});

describe("ClubDirectory", () => {
  it("previews a long category and opens it in place", async () => {
    renderDirectory();
    expect(shown()).not.toContain("Ski Club");
    await userEvent.click(screen.getByRole("button", { name: "See all 5 in Sports" }));
    expect(shown()).toContain("Ski Club");
  });

  it("finds a club by name even when its category was cut short", async () => {
    renderDirectory();
    await userEvent.type(screen.getByRole("textbox"), "ski");
    expect(shown()).toEqual(["Ski Club"]);
    expect(screen.getByText("1 club found")).toBeInTheDocument();
  });

  it("shows all of one category when it is picked", async () => {
    renderDirectory();
    await userEvent.click(screen.getByRole("button", { name: "Sports" }));
    expect(shown()).toHaveLength(5);
  });

  it("offers a way back when nothing matches", async () => {
    renderDirectory();
    await userEvent.type(screen.getByRole("textbox"), "zzz");
    expect(screen.getByText('No club called "zzz"')).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show all clubs" }));
    expect(shown()).toContain("Drama Troupe");
  });
});

describe("following from a tile", () => {
  const ready = async (name: string) => {
    const button = await screen.findByRole("button", { name });
    await waitFor(() => expect(button).toBeEnabled());
    return button;
  };

  it("shows clubs already followed, and unfollows", async () => {
    mockGetMyClubs.mockResolvedValue([clubs[5]]);
    renderDirectory();
    await userEvent.click(await ready("Following Drama Troupe"));
    expect(mockUnfollowClub).toHaveBeenCalledWith("drama");
    expect(await ready("Follow Drama Troupe")).toHaveAttribute("aria-pressed", "false");
  });

  it("names the club on the sign up prompt, then follows it", async () => {
    authenticated = false;
    renderDirectory();
    await userEvent.click(await ready("Follow Drama Troupe"));
    expect(mockFollowClub).not.toHaveBeenCalled();

    const [title, options] = mockOpenAuth.mock.calls[0];
    expect(title).toBe("Sign up to follow Drama Troupe");
    expect(options.tile.label).toBe("DT");
    await act(async () => options.onSignedIn());
    expect(mockFollowClub).toHaveBeenCalledWith("drama");
  });

  it("puts the button back and says so when it fails", async () => {
    mockFollowClub.mockRejectedValue(new Error("500"));
    renderDirectory();
    await userEvent.click(await ready("Follow Drama Troupe"));
    expect(await screen.findByText(/did not go through/)).toBeInTheDocument();
    expect(await ready("Follow Drama Troupe")).toBeInTheDocument();
  });
});
