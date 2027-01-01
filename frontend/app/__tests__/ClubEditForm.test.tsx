import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ClubEditForm from "@/app/components/manage/ClubEditForm";
import type { ApiClub } from "@/app/types";

// Promoted in the club editor: it shows what is stored, sends only a change, and
// stops when the homepage is full.

jest.mock("@/app/lib/actions/revalidate", () => ({
  revalidateClubs: jest.fn(),
  revalidateEvents: jest.fn(),
}));
jest.mock("@/app/lib/manage-club-context", () => ({
  useManageClub: () => ({ reload: jest.fn() }),
}));
jest.mock("@/app/lib/managed-clubs-context", () => ({
  useManagedClubs: () => ({ refresh: jest.fn() }),
}));
jest.mock("@/app/hooks/useClubCategories", () => ({
  useClubCategories: () => ({ categories: [{ slug: "academic", label: "Academic" }], failed: false }),
}));
jest.mock("@/app/components/manage/InterestChips", () => ({
  __esModule: true,
  default: () => null,
}));

const mockGet = jest.fn();
const mockUpdate = jest.fn();
const mockCount = jest.fn();
jest.mock("@/app/lib/services/clubService", () => ({
  ...jest.requireActual("@/app/lib/services/clubService"),
  getClubForEdit: () => mockGet(),
  updateClub: (...args: unknown[]) => mockUpdate(...args),
  countFeaturedClubs: () => mockCount(),
}));

const FULL = "Maximum reached. Contact the platform admin if you want to show your club on the homepage.";

const club = (featured: boolean): ApiClub => ({
  id: "robotics",
  name: "Robotics",
  description: "We build robots that fight other robots.",
  followers: 3,
  logo: null,
  socialLinks: null,
  featured,
  images: [],
  createdAt: "2026-09-01T00:00:00Z",
  category: "academic",
  interests: [],
});

async function open(featured: boolean, count: number) {
  mockGet.mockResolvedValue(club(featured));
  mockCount.mockResolvedValue(count);
  render(<ClubEditForm clubId="robotics" />);
  const box = await screen.findByRole("checkbox", { name: "Promoted" });
  await waitFor(() => expect(mockCount).toHaveBeenCalled());
  return box;
}

const save = () => userEvent.click(screen.getByRole("button", { name: "Save changes" }));

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdate.mockResolvedValue(undefined);
});

it("promotes the club while there is a place", async () => {
  const box = await open(false, 3);
  expect(box).not.toBeChecked();
  await userEvent.click(box);
  await save();
  await waitFor(() =>
    expect(mockUpdate).toHaveBeenCalledWith("robotics", expect.objectContaining({ featured: true })),
  );
});

it("says the maximum is reached when the homepage is full", async () => {
  const box = await open(false, 4);
  expect(await screen.findByText(FULL)).toBeVisible();
  expect(box).toBeDisabled();
});

it("lets a promoted club off a full homepage", async () => {
  const box = await open(true, 4);
  expect(box).toBeChecked();
  expect(box).toBeEnabled();
  expect(screen.queryByText(FULL)).not.toBeInTheDocument();
  await userEvent.click(box);
  await save();
  await waitFor(() =>
    expect(mockUpdate).toHaveBeenCalledWith("robotics", expect.objectContaining({ featured: false })),
  );
});

it("sends nothing about it when it did not change", async () => {
  await open(true, 4);
  await save();
  await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
  expect(mockUpdate.mock.calls[0][1].featured).toBeUndefined();
});

it("can be unticked after the server refused the last place", async () => {
  mockUpdate.mockRejectedValue(new Error(JSON.stringify({ message: FULL })));
  const box = await open(false, 3);
  await userEvent.click(box);
  await save();
  expect(await screen.findByText(new RegExp(`didn't save. ${FULL}`))).toBeVisible();
  expect(box).toBeEnabled();
});
