import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import YouScreen from "@/app/components/you/YouScreen";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn() }) }));
const mockOpenAuth = jest.fn();
jest.mock("@/app/lib/auth-modal-context", () => ({ useAuthModal: () => ({ openAuth: mockOpenAuth }) }));
let auth: Record<string, unknown>;
jest.mock("@/app/lib/auth-context", () => ({ useAuth: () => auth }));
let managed: Record<string, unknown>;
jest.mock("@/app/lib/managed-clubs-context", () => ({ useManagedClubs: () => managed }));

beforeEach(() => {
  window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  managed = { clubs: [], pendingAnswers: 0 };
  auth = { user: { id: 1, name: "Ada Student", roles: ["ROLE_USER"] }, isAuthenticated: true, loading: false, logout: jest.fn() };
});

const hrefs = () => screen.getAllByRole("link").map((link) => link.getAttribute("href"));

it("gives a student their own pages and nothing about running clubs", () => {
  render(<YouScreen />);
  expect(hrefs()).toEqual([
    "/profile",
    "/my-events",
    "/my-calendar",
    "/my-clubs",
    "/profile/settings",
    "/about",
    "/terms-of-service",
    "/privacy-policy",
  ]);
});

it("adds waiting invitations and the club pages for those who have them", () => {
  managed = { clubs: [{}], pendingAnswers: 2 };
  render(<YouScreen />);
  expect(screen.getByRole("link", { name: "Invitations 2" })).toHaveAttribute("href", "/invitations");
  expect(hrefs()).toEqual(expect.arrayContaining(["/manage", "/create-event"]));
  expect(hrefs()).not.toContain("/admin");
});

it("says so when signing out fails", async () => {
  auth = { ...auth, logout: jest.fn().mockRejectedValue(new Error("offline")) };
  render(<YouScreen />);
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("could not sign you out");
});

it("asks a guest to sign in, and keeps the footer's links in reach", async () => {
  auth = { user: null, isAuthenticated: false, loading: false };
  render(<YouScreen />);
  await userEvent.click(screen.getByRole("button", { name: "Sign in or sign up" }));
  expect(mockOpenAuth).toHaveBeenCalled();
  expect(hrefs()).toEqual(["/about", "/terms-of-service", "/privacy-policy"]);
});
