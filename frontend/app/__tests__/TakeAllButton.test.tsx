import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TakeAllButton from "@/app/components/planner/TakeAllButton";
import { makeClub, makeEvent } from "@/app/test-utils/fixtures";
import type { PlannerPick } from "@/app/types";

const saved = new Set<string>();
const mockSetFlag = jest.fn();
const mockFollow = jest.fn();
const mockRefresh = jest.fn();
jest.mock("@/app/lib/my-events-context", () => ({
  useMyEvents: () => ({ flagsOf: (id: string) => ({ saved: saved.has(id), going: false }), setFlag: mockSetFlag }),
}));
jest.mock("@/app/lib/followed-clubs-context", () => ({
  useFollowedClubs: () => ({ isFollowing: () => false, follow: mockFollow, refresh: mockRefresh }),
}));

const eventPick = (id: number): PlannerPick => ({ kind: "event", reason: "", event: makeEvent(id, "2099-01-01T00:00:00Z") });
const clubPick = (id: string): PlannerPick => ({ kind: "club", reason: "", club: makeClub(id, id) });

beforeEach(() => {
  jest.clearAllMocks();
  saved.clear();
  mockSetFlag.mockResolvedValue(undefined);
  mockFollow.mockResolvedValue(undefined);
});

it("saves only the events not saved yet", async () => {
  saved.add("1");
  render(<TakeAllButton picks={[eventPick(1), eventPick(2), eventPick(3)]} />);
  await userEvent.click(screen.getByRole("button", { name: "Save all 3 to my events" }));
  expect(mockSetFlag.mock.calls).toEqual([
    ["2", "saved", true],
    ["3", "saved", true],
  ]);
});

it("says so once everything is saved", () => {
  saved.add("1").add("2");
  render(<TakeAllButton picks={[eventPick(1), eventPick(2)]} />);
  expect(screen.getByRole("button", { name: "Saved to my events" })).toBeDisabled();
});

it("follows both clubs, and re-reads the list when one is refused", async () => {
  mockFollow.mockRejectedValueOnce(new Error("500"));
  render(<TakeAllButton picks={[clubPick("a"), clubPick("b")]} />);
  await userEvent.click(screen.getByRole("button", { name: "Follow both clubs" }));
  expect(mockFollow).toHaveBeenCalledTimes(2);
  expect(await screen.findByText(/did not go through/)).toBeInTheDocument();
  expect(mockRefresh).toHaveBeenCalled();
});

it("leaves a single pick to its own button", () => {
  const { container } = render(<TakeAllButton picks={[eventPick(1)]} />);
  expect(container).toBeEmptyDOMElement();
});
