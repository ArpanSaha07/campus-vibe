import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import EventForm from "@/app/components/event-form/EventForm";
import { ApiError } from "@/app/lib/api";
import { createEvent, updateEvent } from "@/app/lib/event";
import { chooseDraftClub, createEventDraft, publishEventDraft, updateEventDraft } from "@/app/lib/event-drafts";
import { suggestPlaces } from "@/app/lib/places";
import { makeEvent } from "@/app/test-utils/fixtures";
import type { ApiEvent, EventDraft, EventDraftFields } from "@/app/types";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/app/lib/actions/revalidate", () => ({ revalidateEvents: jest.fn(async () => {}) }));
jest.mock("@/app/lib/event", () => ({
  MAX_EVENT_PHOTOS: 10,
  createEvent: jest.fn(),
  updateEvent: jest.fn(),
}));
jest.mock("@/app/lib/event-drafts");
jest.mock("@/app/lib/places", () => ({
  ...jest.requireActual("@/app/lib/places"),
  suggestPlaces: jest.fn(async () => []),
}));
jest.mock("@/app/hooks/useEventFormats", () => ({ useEventFormats: () => ({ formats: [] }) }));
jest.mock("@/app/hooks/useInterestCatalogue", () => ({ useInterestCatalogue: () => ({ interests: [] }) }));
jest.mock("@/app/components/event-form/EventFormatPicker", () => () => null);
jest.mock("@/app/components/profile/edit/InterestPicker", () => () => null);

const CLUBS = [{ clubId: "chess", clubName: "Chess Club", logo: "" }];
const saved = makeEvent(7, "2032-01-13T23:00:00Z");
const draft = {
  id: 5,
  clubId: "chess",
  imageCount: 0,
  updatedAt: "2026-12-30T00:00:00Z",
  importedFrom: null,
  sourceUrl: null,
  reviewReasons: [],
  fields: {
    title: "Blitz night",
    description: "Fast games.",
    dateTime: "2032-01-13T23:00:00Z",
    endTime: "2032-01-14T01:00:00Z",
    location: "Library",
    repeats: "WEEKLY",
    repeatUntil: "2032-01-27",
  } as EventDraftFields,
} satisfies EventDraft;

// Drawn twice, for a phone and for desktop.
const press = (name: string | RegExp) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(createEventDraft).mockResolvedValue(draft);
  jest.mocked(publishEventDraft).mockResolvedValue(saved);
  jest.mocked(updateEvent).mockResolvedValue(saved);
});

it("saves a half filled form as a draft, and tries the same draft again when it fails", async () => {
  render(<EventForm clubs={CLUBS} initialClub="chess" />);
  type(/^Title/, "Blitz");
  jest.mocked(createEventDraft).mockRejectedValueOnce(new ApiError(500, '{"message":"Server is busy"}'));
  press("Save as draft");
  await screen.findByText("Server is busy");

  press("Save as draft");
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/manage/chess/events?tab=drafts"));
  expect(createEventDraft).toHaveBeenLastCalledWith(
    "chess",
    expect.objectContaining({ title: "Blitz", dateTime: null }),
  );
  expect(createEvent).not.toHaveBeenCalled();
});

it("asks a platform admin whose event one from Instagram is, before it goes up", async () => {
  const imported = {
    ...draft,
    clubId: null,
    importedFrom: "somefaculty",
    sourceUrl: "https://www.instagram.com/p/x/",
    reviewReasons: ["@somefaculty has no club page here"],
  };
  render(<EventForm clubs={CLUBS} draft={imported} picksClub backTo="/admin" />);
  expect(screen.getByText("@somefaculty has no club page here")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "@somefaculty on Instagram" })).toHaveAttribute("href", imported.sourceUrl);

  press("Publish");
  expect(await screen.findByText("Pick the club that runs it.")).toBeInTheDocument();
  expect(publishEventDraft).not.toHaveBeenCalled();

  type(/^Club/, "chess");
  press("Publish");
  await waitFor(() => expect(publishEventDraft).toHaveBeenCalledWith(5));
  expect(chooseDraftClub).toHaveBeenCalledWith(5, "chess");
});

it("publishes a draft with its last changes, once nothing is missing", async () => {
  render(<EventForm clubs={CLUBS} draft={draft} />);
  expect(screen.getByText("3 dates. The last is Tue Jan 27.")).toBeInTheDocument();
  type(/^Place/, "");
  press("Publish");
  expect(screen.getByText("Say where it is.")).toBeInTheDocument();
  expect(updateEventDraft).not.toHaveBeenCalled();

  type(/^Place/, "Gym");
  press("Publish");
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/events/event-7-abc123"));
  expect(updateEventDraft).toHaveBeenCalledWith(5, expect.objectContaining({ location: "Gym" }));
  expect(publishEventDraft).toHaveBeenCalledWith(5);
  expect(createEventDraft).not.toHaveBeenCalled();
});

it.each([
  ["Only this date", false],
  ["This and later dates", true],
])("changes a repeating event: %s", async (choice, following) => {
  const event = {
    ...draft.fields,
    id: 7,
    slug: "event-7-abc123",
    organizerId: "chess",
    organizerName: "Chess Club",
    images: [],
    price: "Free",
    seriesId: "s",
    sourceUrl: null,
  } as unknown as ApiEvent;
  render(<EventForm clubs={CLUBS} event={event} />);
  // The dates it repeats on are made once.
  expect(screen.queryByLabelText("Repeats")).toBeNull();
  press(choice);
  press("Save changes");
  await waitFor(() => expect(updateEvent).toHaveBeenCalledWith("7", expect.anything(), following));
});

it("fills the address from a picked place, and forgets both when the place changes", async () => {
  jest.mocked(suggestPlaces).mockResolvedValue([
    { placeId: "t1", name: "Trottier Building", address: "Rue University, Montréal" },
  ]);
  render(<EventForm clubs={CLUBS} initialClub="chess" />);
  const place = screen.getByLabelText(/^Place/);
  const pickIt = async (typed: string) => {
    fireEvent.change(place, { target: { value: typed } });
    fireEvent.click(await screen.findByRole("option", { name: /Trottier/ }));
  };

  await pickIt("trottier");
  expect(place).toHaveValue("Trottier Building");
  const address = screen.getByLabelText(/Street address/);
  expect(address).toHaveValue("Rue University, Montréal");
  expect(address).not.toHaveFocus();
  fireEvent.change(place, { target: { value: "My flat" } });
  expect(address).toHaveValue("");

  await pickIt("trottier");
  press("Save as draft");
  await waitFor(() =>
    expect(createEventDraft).toHaveBeenCalledWith("chess", expect.objectContaining({ placeId: "t1" })),
  );
});
