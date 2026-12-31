import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import HandOver from "@/app/components/manage/HandOver";
import type { ClubAdmin } from "@/app/types";

const mockOffer = jest.fn();
jest.mock("@/app/lib/club-admin-requests", () => ({
  offerOwnership: (...args: unknown[]) => mockOffer(...args),
  cancelOwnershipTransfer: jest.fn(),
}));

const person = (id: number, userName: string, change: Partial<ClubAdmin> = {}): ClubAdmin => ({
  assignmentId: id,
  userId: id,
  userName,
  userEmail: `${id}@mail.mcgill.ca`,
  invitedEmail: null,
  role: "CLUB_ADMIN",
  status: "ACTIVE",
  createdAt: "2026-01-01T00:00:00Z",
  activatedAt: null,
  ...change,
});
const owner = person(1, "Alex Smith", { role: "CLUB_OWNER" });

const show = (team: ClubAdmin[], onChanged = jest.fn().mockResolvedValue(undefined)) => {
  render(
    <HandOver clubId="frosh" clubName="Frosh Crew" team={team} pending={null} asOwner onChanged={onChanged} />,
  );
  return onChanged;
};

beforeEach(() => mockOffer.mockReset().mockResolvedValue({}));

it("offers only people already on the team", async () => {
  show([owner, person(2, "Priya Nair"), person(3, "Sam Okafor"), person(4, "Leo", { status: "PENDING" })]);
  await userEvent.click(screen.getByRole("button", { name: "Hand over" }));
  expect(screen.getByRole("radio", { name: /Priya Nair/ })).toBeChecked();
  expect(screen.getByRole("radio", { name: /Sam Okafor/ })).toBeInTheDocument();
  expect(screen.queryByRole("radio", { name: /Leo|Alex/ })).not.toBeInTheDocument();
});

it("asks the chosen person, with what happens to the owner", async () => {
  const onChanged = show([owner, person(2, "Priya Nair"), person(3, "Sam Okafor")]);
  await userEvent.click(screen.getByRole("button", { name: "Hand over" }));
  await userEvent.click(screen.getByRole("radio", { name: /Sam Okafor/ }));
  await userEvent.click(screen.getByRole("radio", { name: /Leave the team/ }));
  await userEvent.click(screen.getByRole("button", { name: "Ask Sam to take over" }));
  expect(mockOffer).toHaveBeenCalledWith("frosh", 3, "REVOKED");
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("says to invite someone first when nobody can take over", () => {
  show([owner]);
  expect(screen.getByText(/invite someone first/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Hand over" })).not.toBeInTheDocument();
});
