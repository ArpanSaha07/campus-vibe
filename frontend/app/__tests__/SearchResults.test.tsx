import { fireEvent, render, screen } from "@testing-library/react";
import SearchResults from "@/app/components/search-page/SearchResults";
import { makeClub, makeEvent } from "@/app/test-utils/fixtures";

jest.mock("@/app/components/search-page/ResultMosaic", () => ({
  __esModule: true,
  default: ({ events }: { events: { title: string }[] }) => <p>{events.map((e) => e.title).join()}</p>,
}));
jest.mock("@/app/components/club/ClubGrid", () => ({
  __esModule: true,
  default: ({ clubs }: { clubs: { name: string }[] }) => <p>{clubs.map((c) => c.name).join()}</p>,
}));

const events = [makeEvent(1, "2099-01-10T23:00:00Z"), makeEvent(2, "2099-01-11T23:00:00Z")];
const clubs = [makeClub("dance", "Swing Dance")];

it("shows both kinds, then only the one asked for", () => {
  render(<SearchResults events={events} clubs={clubs} />);
  expect(screen.getByText("Event 1,Event 2")).toBeInTheDocument();
  expect(screen.getByText("Swing Dance")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Clubs 1" }));
  expect(screen.queryByText("Event 1,Event 2")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Events 2" }));
  expect(screen.queryByText("Swing Dance")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "All 3" }));
  expect(screen.getByText("Swing Dance")).toBeInTheDocument();
});

it("offers no filter for a kind it did not find", () => {
  render(<SearchResults events={events} clubs={[]} />);
  expect(screen.queryByRole("button", { name: /Clubs/ })).not.toBeInTheDocument();
});
