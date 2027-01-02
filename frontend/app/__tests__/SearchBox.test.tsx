import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SearchBox from "@/app/components/layout/SearchBox";
import { searchClubs, searchEvents } from "@/app/lib/search";
import { toClub, toEventInstance } from "@/app/lib/adapters";
import { ApiError } from "@/app/lib/api";

jest.mock("@/app/lib/search");

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockedSearchEvents = searchEvents as jest.MockedFunction<typeof searchEvents>;
const mockedSearchClubs = searchClubs as jest.MockedFunction<typeof searchClubs>;

const chessEvent = toEventInstance({
  id: 1,
  title: "Chess Night",
  description: "Blitz games",
  dateTime: "2026-08-01T18:00:00Z",
  endTime: "2026-08-01T20:00:00Z",
  createdAt: "2026-07-01T00:00:00Z",
  location: "Student Hall",
  price: "Free",
  organizerId: "chess-club",
  organizerName: "Chess Club",
  followers: 0,
  images: [],
  promoted: false,
  capacity: 20,
  registered: 5,
  topics: [],
  formats: [],
  sourceUrl: null,
  room: null,
  address: null,
  directions: null,
  goodToKnow: [],
  ticketUrl: null,
  registrationOpensAt: null,
  registrationClosesAt: null,
  placeId: null,
  seriesId: null,
  repeats: null,
  slug: "event-abc123",
});

const chessClub = toClub({
  id: "chess-club",
  name: "Chess Club",
  description: "Kings and queens",
  followers: 45,
  logo: null,
  socialLinks: null,
  featured: false,
  images: [],
  createdAt: "2026-07-01T00:00:00Z",
  category: null,
  interests: [],
});

describe("SearchBox", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedSearchEvents.mockResolvedValue([chessEvent]);
    mockedSearchClubs.mockResolvedValue([chessClub]);
  });

  it("debounces typing and shows grouped event and club results", async () => {
    render(<SearchBox />);
    const input = screen.getByRole("textbox", { name: /search events and clubs/i });

    await userEvent.type(input, "chess");

    expect(await screen.findByText("Chess Night")).toBeInTheDocument();
    expect(screen.getByText("Chess Club")).toBeInTheDocument();
    expect(screen.getByText("Events")).toBeInTheDocument();
    expect(screen.getByText("Clubs")).toBeInTheDocument();

    // Debounce: one request after typing stops, not one per keystroke
    expect(mockedSearchEvents).toHaveBeenCalledTimes(1);
    expect(mockedSearchEvents).toHaveBeenCalledWith("chess", 5);
  });

  it("does not search below the minimum query length", async () => {
    render(<SearchBox />);
    await userEvent.type(screen.getByRole("textbox"), "c");

    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(mockedSearchEvents).not.toHaveBeenCalled();
  });

  it("submits to the full results page", async () => {
    render(<SearchBox />);
    const input = screen.getByRole("textbox");

    await userEvent.type(input, "ai networking{enter}");

    expect(mockPush).toHaveBeenCalledWith("/events?q=ai%20networking");
  });

  it("shows an empty state when nothing matches", async () => {
    mockedSearchEvents.mockResolvedValue([]);
    mockedSearchClubs.mockResolvedValue([]);
    render(<SearchBox />);

    await userEvent.type(screen.getByRole("textbox"), "zzzz");

    expect(await screen.findByText(/no matches for/i)).toBeInTheDocument();
  });

  it("discards a response that lands after the query was deleted", async () => {
    let resolveEvents: (value: typeof chessEvent[]) => void = () => {};
    mockedSearchEvents.mockImplementation(
      () => new Promise((resolve) => { resolveEvents = resolve; })
    );
    render(<SearchBox />);
    const input = screen.getByRole("textbox");

    await userEvent.type(input, "ch");
    await waitFor(() => expect(mockedSearchEvents).toHaveBeenCalled());
    await userEvent.clear(input);
    resolveEvents([chessEvent]);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Chess Night")).not.toBeInTheDocument();
  });

  it("reports a rate limit rather than an empty result", async () => {
    mockedSearchEvents.mockRejectedValue(new ApiError(429, ""));
    render(<SearchBox />);

    await userEvent.type(screen.getByRole("textbox"), "chess");

    expect(await screen.findByText(/too many searches/i)).toBeInTheDocument();
    expect(screen.queryByText(/no matches for/i)).not.toBeInTheDocument();
  });

  it("closes the panel and navigates when a result is clicked", async () => {
    render(<SearchBox />);
    await userEvent.type(screen.getByRole("textbox"), "chess");

    const link = await screen.findByText("Chess Night");
    expect(link.closest("a")).toHaveAttribute("href", "/events/event-abc123");

    await userEvent.click(link);
    await waitFor(() =>
      expect(screen.queryByText("Events")).not.toBeInTheDocument()
    );
  });

  it("does not ask again for the words of the results page it opened on", async () => {
    render(<SearchBox initialQuery="chess" />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveValue("chess");

    await userEvent.click(input);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(mockedSearchEvents).not.toHaveBeenCalled();
  });

  it("clears the words and is ready for new ones", async () => {
    render(<SearchBox initialQuery="chess" />);
    await userEvent.click(screen.getByRole("button", { name: "Clear the search" }));

    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear the search" })).not.toBeInTheDocument();
  });
});
