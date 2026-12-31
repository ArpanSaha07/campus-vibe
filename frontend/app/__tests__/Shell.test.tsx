import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import AccountMenu from "@/app/components/layout/AccountMenu";
import SiteHeader from "@/app/components/layout/SiteHeader";
import TabBar from "@/app/components/layout/TabBar";
import Sheet from "@/app/components/ui/Sheet";
import { NotificationsProvider } from "@/app/lib/notifications-context";
import { makeEvent } from "@/app/test-utils/fixtures";

let path = "/";
jest.mock("next/navigation", () => ({
  usePathname: () => path,
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
let query = "";
const mockLogout = jest.fn();
let auth: Record<string, unknown>;
jest.mock("@/app/lib/auth-context", () => ({ useAuth: () => auth }));
const mockOpenAuth = jest.fn();
jest.mock("@/app/lib/auth-modal-context", () => ({ useAuthModal: () => ({ openAuth: mockOpenAuth }) }));
let managed: { clubs: unknown[]; pendingAnswers: number; invitations: unknown[]; ownershipTransfers: unknown[] };
jest.mock("@/app/lib/managed-clubs-context", () => ({ useManagedClubs: () => managed }));
jest.mock("@/app/lib/followed-clubs-context", () => ({
  useFollowedClubs: () => ({ clubs: [{ clubId: "ssmu" }] }),
}));
jest.mock("@/app/lib/my-events-context", () => ({ useMyEvents: () => ({ events: mockNoEvents }) }));
const mockNoEvents: unknown[] = [];
const mockUpcoming = jest.fn();
jest.mock("@/app/lib/event", () => ({ listUpcomingEvents: () => mockUpcoming() }));

const user = (roles: string[]) => ({ id: 1, name: "Alex Student", email: "alex@example.com", roles });
const signIn = (roles = ["ROLE_USER"]) => {
  auth = { user: user(roles), isAuthenticated: true, loading: false, logout: mockLogout };
};
const signOut = () => {
  auth = { user: null, isAuthenticated: false, loading: false, logout: mockLogout };
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  path = "/";
  signIn();
  managed = { clubs: [], pendingAnswers: 0, invitations: [], ownershipTransfers: [] };
  mockLogout.mockResolvedValue(undefined);
  mockUpcoming.mockResolvedValue([]);
});

const header = () =>
  render(
    <NotificationsProvider>
      <SiteHeader />
    </NotificationsProvider>,
  );

describe("SiteHeader", () => {
  it("offers Sign in before the session is known, except to a returning browser", () => {
    auth = { user: null, isAuthenticated: false, loading: true, logout: mockLogout };
    header();
    const button = screen.getByRole("button", { name: "Sign in" });
    // Hidden only under <html data-returning>, which app/layout.tsx sets.
    expect(button).toHaveClass("in-data-returning:invisible");
    expect(button).not.toHaveClass("invisible");
  });

  it("offers a guest one Sign in button and no personal icons", async () => {
    signOut();
    header();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(mockOpenAuth).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Saved events" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
  });

  it("marks the section the page is in", () => {
    path = "/clubs";
    header();
    expect(screen.getByRole("link", { name: "Clubs" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Events" })).not.toHaveAttribute("aria-current");
  });

  it("holds the words of the results page, and nothing on any other page", () => {
    query = "q=dance";
    path = "/events";
    const { unmount } = header();
    // One in the desktop header, one as the phone's top bar.
    expect(screen.getAllByDisplayValue("dance")).toHaveLength(2);
    unmount();
    path = "/clubs";
    header();
    expect(screen.queryByDisplayValue("dance")).not.toBeInTheDocument();
    query = "";
  });

  it("counts new notifications until they are marked read, and remembers it", async () => {
    mockUpcoming.mockResolvedValue([
      makeEvent(1, "2099-01-01T00:00:00Z", { title: "Bake Sale", createdAt: new Date(Date.now() - 3_600_000).toISOString() }),
    ]);
    const { unmount } = header();
    await userEvent.click(await screen.findByRole("button", { name: "Notifications, 1 new" }));
    expect(screen.getByRole("link", { name: /SSMU Events added a new event, Bake Sale/ })).toHaveAttribute("href", "/events/1");

    await userEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
    unmount();

    header();
    expect(await screen.findByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /1 new/ })).not.toBeInTheDocument();
  });
});

describe("AccountMenu", () => {
  const open = async () => {
    render(<AccountMenu />);
    await userEvent.click(screen.getByRole("button", { name: "Your account" }));
    return within(screen.getByRole("region", { name: "Your account" }));
  };
  const labels = (menu: Awaited<ReturnType<typeof open>>) =>
    menu.getAllByRole("link").map((link) => link.textContent).filter((t) => !/About|Terms|Privacy/.test(t ?? ""));

  it("keeps a student's menu to what every student has", async () => {
    expect(labels(await open())).toEqual(["My events", "My clubs", "My profile", "Settings"]);
  });

  it("adds club, invitation and admin links only for those who have them", async () => {
    signIn(["ROLE_USER", "ROLE_ADMIN"]);
    managed = { ...managed, clubs: [{}], pendingAnswers: 2 };
    expect(labels(await open())).toEqual([
      "My events",
      "My clubs",
      "Invitations2",
      "Manage club",
      "Create event",
      "Admin",
      "My profile",
      "Settings",
    ]);
  });

  it("stays open and says so when signing out fails", async () => {
    mockLogout.mockRejectedValue(new Error("offline"));
    const menu = await open();
    await userEvent.click(menu.getByRole("button", { name: "Sign out" }));
    expect(await menu.findByRole("alert")).toHaveTextContent("could not sign you out");
  });

  it("closes on Escape and hands focus back to its button", async () => {
    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Your account" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Your account" })).toHaveFocus();
  });
});

describe("TabBar", () => {
  it("reaches the five main places and opens You as a sheet", async () => {
    render(<TabBar />);
    const bar = within(screen.getByRole("navigation", { name: "Main" }));
    expect(bar.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/", "/events", "/planner", "/clubs"]);

    await userEvent.click(bar.getByRole("button", { name: "You" }));
    const sheet = within(screen.getByRole("dialog", { name: "You" }));
    expect(sheet.getByRole("link", { name: "My events" })).toBeInTheDocument();
  });

  it("offers a guest signing in from You", async () => {
    signOut();
    render(<TabBar />);
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    await userEvent.click(screen.getByRole("button", { name: "Sign in or sign up" }));
    expect(mockOpenAuth).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("gives way to the event page's own bar", () => {
    path = "/events/12";
    const { container } = render(<TabBar />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("Sheet", () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        {open && (
          <Sheet title="Bring your friends" onClose={() => setOpen(false)}>
            <button>Last</button>
          </Sheet>
        )}
      </>
    );
  }

  it("holds focus and the page still while open, and gives both back", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");

    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });
});
