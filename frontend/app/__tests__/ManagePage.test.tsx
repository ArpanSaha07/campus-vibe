import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ManageIndexPage from "@/app/(protected)/manage/page";
import { deleteEventDraft, listMyEventDrafts } from "@/app/lib/event-drafts";
import type { EventDraft, ManagedClub } from "@/app/types";

const replace = jest.fn();
let query = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(query),
}));
jest.mock("@/app/lib/event-drafts");
let managed: Record<string, unknown>;
jest.mock("@/app/lib/managed-clubs-context", () => ({ useManagedClubs: () => managed }));
jest.mock("@/app/components/manage/ManagedClubCard", () => ({
  __esModule: true,
  default: ({ club }: { club: ManagedClub }) => <p>{club.clubName}</p>,
}));

const mockDrafts = jest.mocked(listMyEventDrafts);

const club = (clubId: string, clubName: string) => ({ clubId, clubName }) as ManagedClub;
const draft = (id: number, clubId: string, title: string, importedFrom: string | null = null) =>
  ({
    id,
    clubId,
    fields: { title },
    imageCount: 0,
    updatedAt: "2026-12-30T12:00:00Z",
    importedFrom,
    sourceUrl: null,
    reviewReasons: [],
  }) as unknown as EventDraft;

beforeEach(() => {
  jest.clearAllMocks();
  query = "tab=drafts";
  managed = {
    ready: true,
    failed: false,
    pendingAnswers: 0,
    clubs: [club("chess", "Chess Club"), club("film", "Film Society")],
  };
  mockDrafts.mockResolvedValue([
    draft(1, "chess", "Blitz night"),
    draft(2, "film", "Noir week", "filmsoc"),
  ]);
});

it("lists the drafts of every club, each with its club and a way to finish it", async () => {
  render(<ManageIndexPage />);
  const blitz = (await screen.findByText("Blitz night")).closest("article")!;
  expect(within(blitz).getByText(/For Chess Club/)).toBeInTheDocument();
  expect(within(blitz).getByRole("link", { name: "Finish Blitz night" })).toHaveAttribute(
    "href",
    "/manage/chess/events/drafts/1/edit?from=all",
  );
  expect(screen.getByText("From @filmsoc on Instagram, for Film Society")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /Drafts\s*2/ })).toHaveAttribute("aria-selected", "true");
});

it("opens on the clubs, with the number of drafts beside them", async () => {
  query = "";
  render(<ManageIndexPage />);
  expect(await screen.findByRole("tab", { name: /Drafts\s*2/ })).toBeInTheDocument();
  expect(screen.getByText("Film Society")).toBeInTheDocument();
  expect(screen.queryByText("Blitz night")).not.toBeInTheDocument();
});

it("takes a deleted draft off the list", async () => {
  jest.mocked(deleteEventDraft).mockResolvedValue();
  render(<ManageIndexPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Delete Blitz night" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  await waitFor(() => expect(screen.queryByText("Blitz night")).not.toBeInTheDocument());
  expect(screen.getByRole("tab", { name: /Drafts\s*1/ })).toBeInTheDocument();
});

it("keeps the clubs when the drafts do not load", async () => {
  mockDrafts.mockRejectedValue(new Error("down"));
  render(<ManageIndexPage />);
  expect(await screen.findByText("Drafts didn't load")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /Clubs\s*2/ })).toBeInTheDocument();
});

it("still goes straight to an only club", () => {
  managed.clubs = [club("chess", "Chess Club")];
  render(<ManageIndexPage />);
  expect(replace).toHaveBeenCalledWith("/manage/chess");
  expect(mockDrafts).not.toHaveBeenCalled();
});
