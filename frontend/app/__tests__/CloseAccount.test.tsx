import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CloseAccount from "@/app/components/profile/edit/CloseAccount";
import { apiFetch } from "@/app/lib/api";
import { leaveClosedAccount } from "@/app/lib/session";
import type { ClubRole, User } from "@/app/types";

jest.mock("@/app/lib/api", () => ({ ...jest.requireActual("@/app/lib/api"), apiFetch: jest.fn() }));
jest.mock("@/app/lib/session", () => ({ leaveClosedAccount: jest.fn() }));

const refresh = jest.fn();
let clubs: { clubId: string; clubName: string; role: ClubRole }[] = [];
jest.mock("@/app/lib/managed-clubs-context", () => ({
  useManagedClubs: () => ({ ready: true, clubs, refresh }),
}));

const user = (roles = ["ROLE_USER"]) => ({ id: 1, name: "Uma", roles }) as unknown as User;
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  clubs = [];
  jest.clearAllMocks();
  (apiFetch as jest.Mock).mockResolvedValue(undefined);
});

describe("CloseAccount", () => {
  it("asks once, then deletes the account and leaves", async () => {
    render(<CloseAccount user={user()} />);
    await userEvent.click(button("Close account"));
    expect(apiFetch).not.toHaveBeenCalled();

    await userEvent.click(button("Close my account"));
    expect(apiFetch).toHaveBeenCalledWith("/api/v1/users/me", { method: "DELETE", auth: true });
    await waitFor(() => expect(leaveClosedAccount).toHaveBeenCalled());
  });

  it("stays, and says so, when the server does not answer", async () => {
    (apiFetch as jest.Mock).mockRejectedValue(new Error("down"));
    render(<CloseAccount user={user()} />);
    await userEvent.click(button("Close account"));
    await userEvent.click(button("Close my account"));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(leaveClosedAccount).not.toHaveBeenCalled();
  });

  it("tells a platform admin to transfer the platform", () => {
    render(<CloseAccount user={user(["ROLE_USER", "ROLE_ADMIN"])} />);
    expect(screen.getByText("Transfer platform ownership to another person.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close account" })).not.toBeInTheDocument();
  });

  it("sends an owner to the page where their club is transferred", () => {
    clubs = [{ clubId: "chess", clubName: "Chess Club", role: "CLUB_OWNER" }];
    render(<CloseAccount user={user()} />);
    expect(screen.getByText("Transfer club/s ownership to another person.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Transfer Chess Club" })).toHaveAttribute(
      "href",
      "/manage/chess/admins",
    );
  });

  it("lets an admin leave their club from here", async () => {
    clubs = [{ clubId: "chess", clubName: "Chess Club", role: "CLUB_ADMIN" }];
    render(<CloseAccount user={user()} />);
    expect(screen.getByText("Leave the club/s you are admin of.")).toBeInTheDocument();

    await userEvent.click(button("Leave Chess Club"));
    await userEvent.click(button("Yes, leave"));
    expect(apiFetch).toHaveBeenCalledWith("/api/v1/users/me/managed-clubs/chess", {
      method: "DELETE",
      auth: true,
    });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});
