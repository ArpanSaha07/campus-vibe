import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CreateClubForm from "@/app/components/club/CreateClubForm";
import { Role, type User } from "@/app/types";

/**
 * The one club-creation form, on both of its paths.
 *
 * Both see the same page. What differs is what submitting does: a proposal with
 * its pictures for review, or a club at once for a platform admin (ADR-004).
 *
 * The last tests are about BUG-045: the success callback used to run inside the try that
 * wrapped the write, so a failure to navigate was reported as a failure to
 * create, on top of a club that had just been created. That one has its own
 * test at the bottom.
 */

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: (...args: unknown[]) => mockPush(...args) }),
}));

// Which path the form takes is decided by the signed-in user's roles, so it is
// set per test rather than mocked once with a fixed answer.
let currentUser: User | null = null;
jest.mock("@/app/lib/auth-context", () => ({
  useAuth: () => ({ user: currentUser, isAuthenticated: !!currentUser, loading: false }),
}));

const mockRefresh = jest.fn();
jest.mock("@/app/lib/managed-clubs-context", () => ({
  useManagedClubs: () => ({ refresh: mockRefresh }),
}));

const mockRevalidateClubs = jest.fn();
jest.mock("@/app/lib/actions/revalidate", () => ({
  revalidateClubs: (...args: unknown[]) => mockRevalidateClubs(...args),
}));

jest.mock("@/app/hooks/useClubCategories", () => ({
  useClubCategories: () => ({
    categories: [{ slug: "academic", label: "Academic and professional" }],
    failed: false,
  }),
}));

jest.mock("@/app/hooks/useInterestCatalogue", () => ({
  useInterestCatalogue: () => ({ interests: [], failed: false }),
}));

// Stubbed rather than rendered: it fetches the whole interest catalogue, and
// nothing here is about interests — a change to the picker should not fail
// nineteen tests about logos and required markers.
//
// It is NOT an inert stub, though. It takes `selected` and `onChange` and
// drives them, because stubbing the picker away entirely would leave nothing
// proving that a chosen interest reaches the payload: the form could drop them
// silently and every other test here would still pass.
jest.mock("@/app/components/profile/edit/InterestPicker", () => ({
  __esModule: true,
  default: ({
    selected,
    onChange,
  }: {
    selected: string[];
    onChange: (slugs: string[]) => void;
  }) => (
    <div>
      {/* type=button, or clicking it would submit the form it sits in. */}
      <button type="button" onClick={() => onChange([...selected, "chess"])}>
        stub: add chess
      </button>
      <span data-testid="stub-selected">{selected.join(",")}</span>
    </div>
  ),
}));

const mockCreateClubWithMedia = jest.fn();
const mockCheckClubNameExists = jest.fn();
const mockCountFeaturedClubs = jest.fn();
jest.mock("@/app/lib/services/clubService", () => ({
  // clubSlug stays real: it decides the URL preview this file asserts on, and
  // a stubbed one would make that assertion prove nothing.
  ...jest.requireActual("@/app/lib/services/clubService"),
  checkClubNameExists: (...args: unknown[]) => mockCheckClubNameExists(...args),
  countFeaturedClubs: () => mockCountFeaturedClubs(),
  createClubWithMedia: (...args: unknown[]) => mockCreateClubWithMedia(...args),
}));

const mockProposeClub = jest.fn();
const mockUploadProposalPictures = jest.fn();
jest.mock("@/app/lib/club-creation-requests", () => ({
  proposeClub: (...args: unknown[]) => mockProposeClub(...args),
  uploadProposalPictures: (...args: unknown[]) => mockUploadProposalPictures(...args),
}));

function user(...roles: Role[]): User {
  return {
    id: 1,
    name: "Test Person",
    email: "test@campusvibe.local",
    roles,
    createdAt: "2026-09-01T00:00:00Z",
    emailVerified: true,
  } as User;
}

/** There are two: beside the preview on desktop, at the bottom of a phone. */
async function submit(name: string) {
  await userEvent.click(screen.getAllByRole("button", { name })[0]);
}

function png(name: string) {
  return new File(["x"], name, { type: "image/png" });
}

/** Fills the fields both paths share. */
async function fillCommon(name = "Rooftop Astronomy Club") {
  // These cases test submission, not individual keystrokes. Pasting still
  // exercises the input handlers without re-rendering the preview 80 times.
  const actor = userEvent.setup();
  await actor.click(screen.getByLabelText(/^Name/));
  await actor.paste(name);
  await actor.click(screen.getByLabelText(/Description/));
  await actor.paste("Telescopes on the Burnside roof every clear Thursday night.");
  await actor.selectOptions(screen.getByLabelText(/Category/), "academic");
}

beforeEach(() => {
  jest.clearAllMocks();
  currentUser = null;
  mockCheckClubNameExists.mockResolvedValue(false);
  mockCreateClubWithMedia.mockResolvedValue({ clubId: "rooftop-astronomy-club" });
  mockProposeClub.mockResolvedValue({ id: 1 });
  mockUploadProposalPictures.mockResolvedValue(true);
  mockRevalidateClubs.mockResolvedValue(undefined);
  mockCountFeaturedClubs.mockResolvedValue(0);
});

describe("CreateClubForm — one page for everyone", () => {
  it.each([
    ["an admin", [Role.USER, Role.ADMIN], "Create club"],
    ["an ordinary user", [Role.USER], "Send for review"],
  ])("shows %s the same sections", (_label, roles, button) => {
    currentUser = user(...roles);
    render(<CreateClubForm />);

    expect(screen.getByRole("heading", { level: 1, name: "Start a club page" })).toBeInTheDocument();
    for (const name of ["The club", "Logo", "Photos", "What is the club about?", "Links and contact"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("checkbox", { name: "Promoted" })).not.toBeChecked();
    expect(screen.getAllByRole("button", { name: button })).toHaveLength(2);
  });

  it("asks only an ordinary user for a message to the reviewer", () => {
    currentUser = user(Role.USER);
    const { unmount } = render(<CreateClubForm />);
    expect(screen.getByLabelText(/Message/)).toBeInTheDocument();
    unmount();

    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);
    expect(screen.queryByLabelText(/Message/)).not.toBeInTheDocument();
  });

  it("offers only the image types the server will store", () => {
    // `image/*` let the picker offer an SVG or a HEIC photo that the backend
    // then refused (BUG-039).
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    for (const label of ["Logo file", "Photo files"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute(
        "accept",
        "image/png,image/jpeg,image/webp",
      );
    }
  });
});

describe("CreateClubForm — pictures", () => {
  it("sends the logo and the photos after the proposal, in order", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    const [logo, first, second] = ["logo.png", "1.png", "2.png"].map(png);

    await fillCommon();
    await userEvent.upload(screen.getByLabelText("Logo file"), logo);
    await userEvent.upload(screen.getByLabelText("Photo files"), [first, second]);
    await screen.findByAltText("Photo 2");
    await submit("Send for review");

    await waitFor(() =>
      expect(mockUploadProposalPictures).toHaveBeenCalledWith(1, logo, [first, second]),
    );
  });

  it("takes a photo away again", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    const [first, second] = ["1.png", "2.png"].map(png);

    await fillCommon();
    await userEvent.upload(screen.getByLabelText("Photo files"), [first, second]);
    await userEvent.click(await screen.findByRole("button", { name: "Remove photo 1" }));
    await submit("Send for review");

    await waitFor(() =>
      expect(mockUploadProposalPictures).toHaveBeenCalledWith(1, null, [second]),
    );
  });

  it("keeps five photos and says the rest were left out", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    await userEvent.upload(
      screen.getByLabelText("Photo files"),
      [1, 2, 3, 4, 5, 6].map((n) => png(`${n}.png`)),
    );

    expect(await screen.findByAltText("Photo 5")).toBeInTheDocument();
    expect(screen.queryByAltText("Photo 6")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add photos" })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/5 photos/);
  });

  it("still confirms a proposal whose pictures did not arrive, and says so", async () => {
    currentUser = user(Role.USER);
    mockUploadProposalPictures.mockResolvedValue(false);
    render(<CreateClubForm />);

    await fillCommon();
    await submit("Send for review");

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/create-club/sent?pictures=missing"),
    );
  });

  it("gives them to the club an admin creates", async () => {
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);
    const photo = png("1.png");

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@yourclub.ca");
    await userEvent.upload(screen.getByLabelText("Photo files"), photo);
    await screen.findByAltText("Photo 1");
    await submit("Create club");

    await waitFor(() =>
      expect(mockCreateClubWithMedia).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ photos: [photo] }),
      ),
    );
  });
});

describe("CreateClubForm — interests reach the payload", () => {
  // What the picker is *for*. Everything else in this file could pass while the
  // form quietly discarded every interest, because nothing else looks at them:
  // they are not a field the user can read back, so a break here is invisible
  // until a club is tagged with nothing and stops matching anyone.

  it("holds what the picker reports and hands it back to it", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    expect(screen.getByTestId("stub-selected")).toHaveTextContent("");
    await userEvent.click(screen.getByRole("button", { name: "stub: add chess" }));

    // Round-tripped through the form's state rather than held by the picker.
    expect(screen.getByTestId("stub-selected")).toHaveTextContent("chess");
  });

  it("sends them with a proposal", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.click(screen.getByRole("button", { name: "stub: add chess" }));
    await submit("Send for review");

    await waitFor(() => expect(mockProposeClub).toHaveBeenCalledTimes(1));
    expect(mockProposeClub).toHaveBeenCalledWith(
      expect.objectContaining({ interests: ["chess"] }),
    );
  });

  it("sends them when an admin creates the club directly", async () => {
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@yourclub.ca");
    await userEvent.click(screen.getByRole("button", { name: "stub: add chess" }));
    await submit("Create club");

    await waitFor(() => expect(mockCreateClubWithMedia).toHaveBeenCalledTimes(1));
    // Two arguments: the club itself, then the media and links. Interests ride
    // on the first, since they are part of what the club *is*.
    expect(mockCreateClubWithMedia).toHaveBeenCalledWith(
      expect.objectContaining({ interests: ["chess"] }),
      expect.anything(),
    );
  });

  it("sends an empty list when nothing was picked", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await submit("Send for review");

    await waitFor(() => expect(mockProposeClub).toHaveBeenCalledTimes(1));
    // An empty array, not undefined or a missing key: the backend caps the list
    // rather than requiring one, and a null would not survive the JSON body.
    expect(mockProposeClub).toHaveBeenCalledWith(expect.objectContaining({ interests: [] }));
  });
});

describe("CreateClubForm — Promoted", () => {
  // For a proposal it is a request the reviewer sees; approving does not grant it.
  it("goes with a proposal", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.click(screen.getByRole("checkbox", { name: "Promoted" }));
    await submit("Send for review");

    await waitFor(() =>
      expect(mockProposeClub).toHaveBeenCalledWith(expect.objectContaining({ featured: true })),
    );
  });

  it("cannot be checked when the homepage is full", async () => {
    mockCountFeaturedClubs.mockResolvedValue(4);
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);

    expect(await screen.findByText(/^Maximum reached\. Contact the platform admin/)).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Promoted" })).toBeDisabled();
  });

  it("is sent when an admin checks it", async () => {
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@yourclub.ca");
    const promoted = screen.getByRole("checkbox", { name: "Promoted" });
    expect(promoted).not.toBeChecked();
    await userEvent.click(promoted);
    await submit("Create club");

    await waitFor(() => expect(mockCreateClubWithMedia).toHaveBeenCalledTimes(1));
    expect(mockCreateClubWithMedia).toHaveBeenCalledWith(
      expect.objectContaining({ featured: true }),
      expect.anything(),
    );
  });
});

describe("CreateClubForm — contact links reach the payload", () => {
  // Same reason the interests have a block of their own: a link is not
  // something the user reads back off the form after submitting, so the whole
  // file could stay green while the proposal path dropped every one of them --
  // which is exactly what it did until 2026-09-10.

  it("sends what was typed with a proposal", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@astronomy.ca");
    await userEvent.type(screen.getByLabelText(/Website/), "https://astronomy.ca");
    await userEvent.type(screen.getByLabelText(/Instagram/), "@astronomy");
    await submit("Send for review");

    await waitFor(() => expect(mockProposeClub).toHaveBeenCalledTimes(1));
    expect(mockProposeClub).toHaveBeenCalledWith(
      expect.objectContaining({
        socialLinks: expect.objectContaining({
          email: "hello@astronomy.ca",
          website: "https://astronomy.ca",
          // Sent as typed. The handle becomes https://instagram.com/astronomy
          // on the server, which is the one place that decision lives.
          instagram: "@astronomy",
        }),
      }),
    );
  });

  it("refuses an Instagram value that is not a handle", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Instagram/), "evil.com/astronomy");
    await submit("Send for review");

    // Not silently turned into an Instagram link that is not one.
    expect(await screen.findByText(/should be your handle/)).toBeInTheDocument();
    expect(mockProposeClub).not.toHaveBeenCalled();
  });

  it("lets a proposal through with none of them, unlike the admin path", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await submit("Send for review");

    // A student may not have an address for the club yet, and refusing the
    // form over it would be refusing the club.
    await waitFor(() => expect(mockProposeClub).toHaveBeenCalledTimes(1));
  });

  it("refuses a link that could not go in an href, on the proposal path too", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Website/), "javascript:alert(1)");
    await submit("Send for review");

    // The server refuses this too, and that is the control -- this is what
    // turns its 400 into a message beside the field that caused it.
    expect(await screen.findByText(/must be a http or https link/)).toBeInTheDocument();
    expect(mockProposeClub).not.toHaveBeenCalled();
  });

  it("refuses an address that is not one, without demanding it", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "astronomy.ca");
    await submit("Send for review");

    expect(await screen.findByText(/valid email address/)).toBeInTheDocument();
    expect(mockProposeClub).not.toHaveBeenCalled();
  });
});

describe("CreateClubForm — the contact email seeds the official one", () => {
  // The club's own address, and its recovery channel. It had no way of being
  // set at creation, so every club started without one until a platform admin
  // went and added it by hand.

  it("sends it with the club an admin creates", async () => {
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@astronomy.ca");
    await submit("Create club");

    await waitFor(() => expect(mockCreateClubWithMedia).toHaveBeenCalledTimes(1));
    // On the club argument, not the media one: the address is part of what the
    // club *is*, and it goes in the create call rather than the PUT that
    // follows. The links carry the same value separately, and the two are
    // independent from then on.
    expect(mockCreateClubWithMedia).toHaveBeenCalledWith(
      expect.objectContaining({ officialEmail: "hello@astronomy.ca" }),
      expect.objectContaining({
        socialLinks: expect.objectContaining({ email: "hello@astronomy.ca" }),
      }),
    );
  });

  it("does not send one from a proposal, which has no club to hang it on", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@astronomy.ca");
    await submit("Send for review");

    // The address travels inside the links, and approval reads it out of them.
    // A second copy on the proposal would be two values that could disagree.
    await waitFor(() => expect(mockProposeClub).toHaveBeenCalledTimes(1));
    expect(mockProposeClub.mock.calls[0][0]).not.toHaveProperty("officialEmail");
  });
});

describe("CreateClubForm — required fields", () => {
  it("marks name, description and category", () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    for (const label of [/^Name/, /Description/, /Category/]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-required", "true");
    }
    expect(screen.getByLabelText(/Contact email/)).toHaveAttribute("aria-required", "false");
  });

  it("also marks the contact email for an admin, which the validator demands", () => {
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);
    expect(screen.getByLabelText(/Contact email/)).toHaveAttribute("aria-required", "true");
  });

  it("refuses a club without a category, and goes to the field", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    await fillCommon();
    await userEvent.selectOptions(screen.getByLabelText(/Category/), "");
    await submit("Send for review");

    expect(await screen.findByText("Pick a category")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/Category/)).toHaveFocus());
    expect(mockProposeClub).not.toHaveBeenCalled();
  });

  it("does not set the native required attribute, which would pre-empt the validator", () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);
    // Asserted on the attribute, not with toBeRequired: jest-dom counts
    // aria-required as required, so that matcher cannot tell the two apart —
    // and the whole point here is that one is set and the other is not.
    expect(screen.getByLabelText(/^Name/)).not.toHaveAttribute("required");
  });

  it("turns off native validation, which pre-empts the validator just as hard", () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    // Without this, a form holding an invalid type=email or type=url control
    // never fires submit at all: the browser blocks it and shows a bubble, and
    // the message `clubValidator` wrote beside the field is never rendered.
    // The contact email is optional on this path, so a typo in it used to be
    // silently unsubmittable rather than explained.
    expect(screen.getByLabelText(/^Name/).closest("form")).toHaveAttribute("novalidate");
  });
});

describe("CreateClubForm — submitting a proposal", () => {
  it("creates no club and confirms that a reviewer has it", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await fillCommon();
    await submit("Send for review");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/create-club/sent"));
    expect(mockProposeClub).toHaveBeenCalledTimes(1);
    // The proposal path must not touch the club-creating endpoint at all.
    expect(mockCreateClubWithMedia).not.toHaveBeenCalled();
  });
});

describe("CreateClubForm — submitting as an admin", () => {
  it("creates the club, refreshes what the UI knows, and lands on its dashboard", async () => {
    currentUser = user(Role.USER, Role.ADMIN);
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@yourclub.ca");
    await submit("Create club");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/manage/rooftop-astronomy-club"));
    // Without these the admin owns a club the navbar does not know about, and
    // the clubs grid is missing it for up to five minutes.
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockRevalidateClubs).toHaveBeenCalled();
  });
});

describe("CreateClubForm — how failures surface", () => {
  // These tests reject on purpose, and the hook logs every failure it handles.
  // Silenced here rather than suite-wide, so an unexpected console.error
  // anywhere else still shows up in the run.
  let logged: jest.SpyInstance;
  beforeEach(() => {
    logged = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => logged.mockRestore());

  it("puts a submission failure in the toast, not above the form", async () => {
    currentUser = user(Role.USER);
    mockProposeClub.mockRejectedValue(new Error("The server is not accepting new clubs right now."));
    render(<CreateClubForm />);

    await fillCommon();
    await submit("Send for review");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The server is not accepting new clubs right now.");
    // Still on the form, with what was typed still there.
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Rooftop Astronomy Club");
  });

  it("reports the server's message rather than the raw response body", async () => {
    currentUser = user(Role.USER);
    // ApiError carries the response body as its message, so an unparsed one
    // showed the user a line of JSON.
    mockProposeClub.mockRejectedValue(new Error('{"message":"That name is already taken."}'));
    render(<CreateClubForm />);

    await fillCommon();
    await submit("Send for review");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("That name is already taken.");
    expect(alert).not.toHaveTextContent("{");
  });

  it("keeps a per-field error beside its field", async () => {
    currentUser = user(Role.USER);
    render(<CreateClubForm />);

    await userEvent.type(screen.getByLabelText(/^Name/), "ab");
    await userEvent.type(screen.getByLabelText(/Description/), "Long enough to pass.");
    await submit("Send for review");

    expect(await screen.findByText(/at least 3 characters/i)).toBeInTheDocument();
    // A validation failure is not a submission failure, so nothing hovers.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockProposeClub).not.toHaveBeenCalled();
  });

  it("says the club WAS created when only the navigation fails (BUG-045, BUG-047)", async () => {
    currentUser = user(Role.USER, Role.ADMIN);
    // The club is written, then revalidating the cache tag throws. Two wrong
    // answers are possible here and both have shipped: claiming the club could
    // not be created (BUG-045), and saying nothing at all while blanking the
    // form (BUG-047). The right answer names what happened.
    mockRevalidateClubs.mockRejectedValue(new Error("revalidation exploded"));
    render(<CreateClubForm />);

    await fillCommon();
    await userEvent.type(screen.getByLabelText(/Contact email/), "hello@yourclub.ca");
    await submit("Create club");

    await waitFor(() => expect(mockCreateClubWithMedia).toHaveBeenCalledTimes(1));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Your club was created/i);
    expect(alert).toHaveTextContent(/under Manage/i);
    expect(alert).not.toHaveTextContent(/could not be created/i);
    // And it is still logged, so the cause is recoverable from the console
    // rather than being swallowed by the friendlier message.
    expect(logged).toHaveBeenCalledWith("Error after creating club:", expect.any(Error));
  });
});
