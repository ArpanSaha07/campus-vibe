import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InvitationCard from "@/app/components/manage/InvitationCard";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
const mockRefresh = jest.fn();
jest.mock("@/app/lib/managed-clubs-context", () => ({
  useManagedClubs: () => ({ refresh: mockRefresh }),
}));

const card = (over: Partial<React.ComponentProps<typeof InvitationCard>> = {}) =>
  render(
    <InvitationCard
      clubName="Hack Club"
      clubLogo={null}
      from="Sam invited you to help run"
      means={["Create and edit events"]}
      accept={jest.fn().mockResolvedValue({ clubId: "hack-club" })}
      decline={jest.fn().mockResolvedValue(undefined)}
      {...over}
    />,
  );

beforeEach(() => jest.clearAllMocks());

it("opens the club's dashboard once it is accepted", async () => {
  card();
  await userEvent.click(screen.getByRole("button", { name: "Accept" }));
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/manage/hack-club"));
  expect(mockRefresh).toHaveBeenCalled();
});

it("stays on the page after a no", async () => {
  card();
  await userEvent.click(screen.getByRole("button", { name: "Decline" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(mockPush).not.toHaveBeenCalled();
});

it("says so when the answer did not go through, and lets it be given again", async () => {
  card({ takeover: true, accept: jest.fn().mockRejectedValue(new Error("offline")) });
  await userEvent.click(screen.getByRole("button", { name: "Become the owner" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Become the owner" })).toBeEnabled();
  expect(mockRefresh).not.toHaveBeenCalled();
});
