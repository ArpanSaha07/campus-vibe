import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminClubs from "@/app/components/admin/AdminClubs";
import DeleteClub from "@/app/components/admin/DeleteClub";
import { revalidateClubs, revalidateEvents } from "@/app/lib/actions/revalidate";
import { apiFetch } from "@/app/lib/api";
import { listEventsByClub } from "@/app/lib/event";
import type { Club } from "@/app/types";

jest.mock("@/app/lib/api", () => ({ ...jest.requireActual("@/app/lib/api"), apiFetch: jest.fn() }));
jest.mock("@/app/lib/event", () => ({ listEventsByClub: jest.fn() }));
jest.mock("@/app/lib/actions/revalidate", () => ({
  revalidateClubs: jest.fn(),
  revalidateEvents: jest.fn(),
}));
const refresh = jest.fn();
jest.mock("@/app/lib/managed-clubs-context", () => ({ useManagedClubs: () => ({ refresh }) }));

const onDeleted = jest.fn();
const button = (name: string) => screen.getByRole("button", { name });
const dialog = () => within(screen.getByRole("dialog"));

beforeEach(() => {
  jest.resetAllMocks();
  (apiFetch as jest.Mock).mockResolvedValue(undefined);
  (listEventsByClub as jest.Mock).mockResolvedValue([{}, {}, {}]);
});

describe("DeleteClub", () => {
  const show = () =>
    render(<DeleteClub clubId="chess" name="Chess Club" followers={1} onDeleted={onDeleted} />);

  it("says what goes, then deletes and drops the cached lists", async () => {
    show();
    await userEvent.click(button("Delete Chess Club"));
    expect(await dialog().findByText(/3 events/)).toHaveTextContent("1 student will stop following");
    expect(apiFetch).not.toHaveBeenCalled();

    await userEvent.click(dialog().getByRole("button", { name: "Delete club" }));
    expect(apiFetch).toHaveBeenCalledWith("/api/v1/clubs/chess", { method: "DELETE", auth: true });
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(revalidateClubs).toHaveBeenCalled();
    expect(revalidateEvents).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it("deletes nothing when they keep it", async () => {
    show();
    await userEvent.click(button("Delete Chess Club"));
    await userEvent.click(button("Keep it"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("stays open and says so when the server refuses", async () => {
    (apiFetch as jest.Mock).mockRejectedValue(new Error("down"));
    show();
    await userEvent.click(button("Delete Chess Club"));
    await userEvent.click(dialog().getByRole("button", { name: "Delete club" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("still finishes when only the cache refresh fails", async () => {
    (revalidateClubs as jest.Mock).mockRejectedValue(new Error("offline"));
    show();
    await userEvent.click(button("Delete Chess Club"));
    await userEvent.click(dialog().getByRole("button", { name: "Delete club" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
  });
});

describe("AdminClubs", () => {
  const clubs = Array.from({ length: 12 }, (_, i) => ({
    clubId: `club-${i}`,
    name: `Club ${String(i).padStart(2, "0")}`,
    followers: 0,
    logo: "",
  })) as unknown as Club[];

  it("shows ten, then all, and narrows to a search", async () => {
    render(<AdminClubs clubs={clubs} failed={false} onDeleted={onDeleted} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    await userEvent.click(button("Show all 12 clubs"));
    expect(screen.getAllByRole("listitem")).toHaveLength(12);

    await userEvent.type(screen.getByRole("searchbox"), "club 07");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Manage Club 07" })).toHaveAttribute("href", "/manage/club-7");
    expect(button("Delete Club 07")).toBeInTheDocument();
  });
});
