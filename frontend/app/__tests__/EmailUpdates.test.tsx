import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationsPage from "@/app/(protected)/profile/edit/notifications/page";

const mockGet = jest.fn();
const mockSave = jest.fn();
jest.mock("@/app/lib/profile", () => ({
  getNotificationPreferences: () => mockGet(),
  saveNotificationPreferences: (preferences: unknown) => mockSave(preferences),
}));
let managed: { clubId: string }[] = [];
jest.mock("@/app/lib/managed-clubs-context", () => ({ useManagedClubs: () => ({ clubs: managed }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const ALL_ON = {
  eventReminders: true,
  clubAnnouncements: true,
  weeklyDigest: true,
  newFollowerEvents: true,
  productNews: true,
  eventChanges: true,
  clubTeamUpdates: true,
  registrationReminders: true,
  teamUpdateFrequency: "WEEKLY",
};

beforeEach(() => {
  managed = [];
  mockGet.mockReset().mockResolvedValue(ALL_ON);
  mockSave.mockReset().mockImplementation(async (preferences) => preferences);
});

const digest = () => screen.findByRole("switch", { name: "Weekly digest" });

it("saves a switch when it is pressed", async () => {
  render(<NotificationsPage />);
  await userEvent.click(await digest());
  expect(mockSave).toHaveBeenCalledWith({ ...ALL_ON, weeklyDigest: false });
  expect(await digest()).not.toBeChecked();
});

it("puts the switch back and says so when the save fails", async () => {
  mockSave.mockRejectedValue(new Error("offline"));
  render(<NotificationsPage />);
  await userEvent.click(await digest());
  expect(await screen.findByRole("alert")).toHaveTextContent("didn't save");
  expect(await digest()).toBeChecked();
});

it("sends a second change after the first, with both in it", async () => {
  let finish = () => {};
  mockSave.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
  render(<NotificationsPage />);
  await userEvent.click(await digest());
  await userEvent.click(screen.getByRole("switch", { name: "Event reminders" }));
  expect(mockSave).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
  expect(mockSave).toHaveBeenLastCalledWith({ ...ALL_ON, weeklyDigest: false, eventReminders: false });
});

it("offers only the emails that exist, and keeps the others as they were stored", async () => {
  mockGet.mockResolvedValue({ ...ALL_ON, clubAnnouncements: false });
  render(<NotificationsPage />);
  await userEvent.click(await digest());
  expect(screen.getAllByRole("switch")).toHaveLength(5);
  expect(mockSave).toHaveBeenCalledWith({ ...ALL_ON, clubAnnouncements: false, weeklyDigest: false });
});

it("lets people who run a club choose how often they hear about its events", async () => {
  managed = [{ clubId: "chess" }];
  render(<NotificationsPage />);
  expect(await screen.findByRole("button", { name: "Every Monday too" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "Only before events" }));
  expect(mockSave).toHaveBeenCalledWith({ ...ALL_ON, teamUpdateFrequency: "BEFORE_EVENTS" });

  await userEvent.click(screen.getByRole("switch", { name: "Events you run" }));
  expect(screen.queryByRole("button", { name: "Every day too" })).not.toBeInTheDocument();
});
