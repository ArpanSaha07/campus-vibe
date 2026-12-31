import { render, screen } from "@testing-library/react";
import MyClubsPage from "@/app/(protected)/my-clubs/page";
import { listUpcomingEvents } from "@/app/lib/event";
import { makeClub, makeEvent } from "@/app/test-utils/fixtures";

jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));
jest.mock("@/app/lib/event", () => ({ listUpcomingEvents: jest.fn() }));
let followed: Record<string, unknown>;
jest.mock("@/app/lib/followed-clubs-context", () => ({ useFollowedClubs: () => followed }));
jest.mock("@/app/components/club/ClubGrid", () => ({
  __esModule: true,
  default: ({ clubs }: { clubs: { name: string }[] }) => <p>{clubs.map((c) => c.name).join()}</p>,
}));
jest.mock("@/app/components/event/EventPhotoCard", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/components/event/SaveHeart", () => ({ __esModule: true, default: () => null }));

const mockEvents = jest.mocked(listUpcomingEvents);

beforeEach(() => {
  followed = { ready: true, failed: false, clubs: [makeClub("ssmu", "SSMU")] };
});

it("shows what is next from followed clubs only", async () => {
  mockEvents.mockResolvedValue([
    makeEvent(1, "2099-01-10T23:00:00Z", { title: "Mine" }),
    makeEvent(2, "2099-01-11T23:00:00Z", { title: "Someone else's", organizerId: "chess" }),
  ]);
  render(<MyClubsPage />);
  expect(await screen.findByText("Mine")).toBeInTheDocument();
  expect(screen.queryByText("Someone else's")).not.toBeInTheDocument();
});

it("still lists the clubs when the events do not load", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockEvents.mockRejectedValue(new Error("down"));
  render(<MyClubsPage />);
  expect(await screen.findByText("SSMU")).toBeInTheDocument();
  expect(screen.queryByText(/Coming up/)).not.toBeInTheDocument();
});

it("points someone who follows nothing to the clubs", () => {
  followed = { ready: true, failed: false, clubs: [] };
  render(<MyClubsPage />);
  expect(screen.getByRole("link", { name: "Find clubs to follow" })).toHaveAttribute("href", "/clubs");
});
