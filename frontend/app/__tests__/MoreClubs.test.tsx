import { render, screen } from "@testing-library/react";
import MoreClubs, { similarClubs } from "@/app/components/club-page/MoreClubs";
import type { Club } from "@/app/types";

const mockGetAllClubs = jest.fn();
jest.mock("@/app/lib/club", () => ({ getAllClubs: () => mockGetAllClubs() }));
jest.mock("@/app/components/club/FollowButton", () => ({ __esModule: true, default: () => null }));

const club = (clubId: string, category: string | null, followers = 0) =>
  ({ clubId, name: clubId, category, followers, images: [], logo: "" }) as unknown as Club;

const CHESS = club("chess", "games", 50);
const ALL = [
  CHESS,
  club("go", "games", 3),
  club("bridge", "games", 9),
  club("ski", "sports", 99),
  club("new", null, 99),
  club("poker", "games", 1),
  club("darts", "games", 2),
  club("cards", "games", 0),
];

describe("similarClubs", () => {
  it("picks four of the same category, most followed first, without the club itself", () => {
    expect(similarClubs(ALL, CHESS).map((c) => c.clubId)).toEqual([
      "bridge",
      "go",
      "darts",
      "poker",
    ]);
  });

  it("does not group clubs that have no category", () => {
    expect(similarClubs([...ALL, club("other", null)], club("new", null))).toEqual([]);
  });
});

describe("MoreClubs", () => {
  it("links to the clubs and to all of them", async () => {
    mockGetAllClubs.mockResolvedValue(ALL);
    render(await MoreClubs({ club: CHESS }));
    expect(screen.getByRole("heading", { name: "More clubs like this" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All clubs" })).toHaveAttribute("href", "/clubs");
    expect(screen.getByRole("link", { name: /bridge/ })).toHaveAttribute("href", "/clubs/bridge");
  });

  it("is not there when the club is the only one of its kind, or the clubs do not load", async () => {
    mockGetAllClubs.mockResolvedValue(ALL);
    expect(await MoreClubs({ club: club("ski", "sports") })).toBeNull();
    mockGetAllClubs.mockRejectedValue(new Error("down"));
    expect(await MoreClubs({ club: CHESS })).toBeNull();
  });
});
