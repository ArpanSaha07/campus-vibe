import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiFetch } from "@/app/lib/api";
import { AuthProvider, useAuth } from "@/app/lib/auth-context";
import { RETURNING_KEY } from "@/app/lib/returning";
import { checkSession, continueSession, resetSessionForTests } from "@/app/lib/session";
import { Role, type AuthResponse, type SessionResponse, type User } from "@/app/types";

// Runs the real session module against a fake server, because what matters is
// how they behave together: what is sent, and what a late answer can undo.

const testUser: User = {
  id: 1,
  name: "Test",
  email: "test@campus.com",
  roles: [Role.USER],
  createdAt: "2026-01-01T00:00:00Z",
  emailVerified: true,
  authProvider: "LOCAL",
};

const auth = (token = "jwt-1", user = testUser): AuthResponse => ({ token, expiresInSeconds: 900, user });
const SIGNED_IN: SessionResponse = { status: "SIGNED_IN", session: auth(), remembered: null };
const NONE: SessionResponse = { status: "NONE", session: null, remembered: null };
const REMEMBERED: SessionResponse = {
  status: "REMEMBERED",
  session: null,
  remembered: { name: "Test", email: "test@campus.com" },
};

const json = (body: unknown) =>
  ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  }) as unknown as Response;
const noContent = () => ({ ok: true, status: 204, headers: new Headers() }) as unknown as Response;

const mockFetch = jest.fn();
const callsTo = (path: string) => mockFetch.mock.calls.filter(([url]) => String(url).endsWith(path));

/** Delivers to every other channel with the name, as browsers do. */
class FakeChannel {
  static open: FakeChannel[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor(readonly name: string) {
    FakeChannel.open.push(this);
  }
  postMessage(data: unknown) {
    FakeChannel.open.filter((c) => c !== this).forEach((c) => c.onmessage?.({ data }));
  }
  close() {
    FakeChannel.open = FakeChannel.open.filter((c) => c !== this);
  }
}

function Probe() {
  const { user, loading, isAuthenticated, remembered, logout, refreshUser, applyUser } = useAuth();
  if (loading) return <p>loading</p>;
  return (
    <div>
      <p>{isAuthenticated ? `signed-in:${user?.email}` : "signed-out"}</p>
      <p>name:{user?.name ?? "none"}</p>
      <p>remembered:{remembered?.name ?? "none"}</p>
      <button onClick={() => logout().catch(() => {})}>logout</button>
      <button onClick={() => void logout({ forget: true })}>forget</button>
      <button onClick={() => void refreshUser()}>refresh</button>
      <button onClick={() => applyUser({ ...testUser, name: "Applied" })}>apply</button>
    </div>
  );
}

function renderWith(first: SessionResponse) {
  mockFetch.mockResolvedValueOnce(json(first));
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch as unknown as typeof fetch;
  (global as { BroadcastChannel?: unknown }).BroadcastChannel = FakeChannel;
  localStorage.clear();
});

afterEach(() => {
  resetSessionForTests();
  FakeChannel.open = [];
  jest.restoreAllMocks();
});

describe("on page load", () => {
  it("restores the session from the cookie, as a request that needs no preflight", async () => {
    renderWith(SIGNED_IN);
    expect(await screen.findByText("signed-in:test@campus.com")).toBeInTheDocument();

    const [url, init] = mockFetch.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/auth\/session$/);
    expect(init.credentials).toBe("include");
    expect(init.headers).toEqual({});
  });

  it("offers to continue when the browser is only remembered", async () => {
    renderWith(REMEMBERED);
    expect(await screen.findByText("remembered:Test")).toBeInTheDocument();
    expect(screen.getByText("signed-out")).toBeInTheDocument();
  });

  it("keeps no credential in localStorage and deletes the old one", async () => {
    localStorage.setItem("cv_jwt", "old-token");
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");
    // Only a yes: this browser was signed in last time. Not who, and no credential.
    expect({ ...localStorage }).toEqual({ [RETURNING_KEY]: "1" });
  });
});

/*
 * BUG-072. A deploy takes the API down for about 30 seconds, and a page loaded in
 * that window must not come up signed out.
 */
describe("when the API is down as the page loads", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
  const refuse = (status: number) =>
    ({ ok: false, status, headers: new Headers(), text: async () => "" }) as unknown as Response;
  const renderProbe = () =>
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

  it.each([500, 502, 503, 504, "network"])("waits through %s, then signs in", async (failure) => {
    if (typeof failure === "number") mockFetch.mockResolvedValueOnce(refuse(failure));
    else mockFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    mockFetch.mockResolvedValueOnce(json(SIGNED_IN));

    renderProbe();
    await advance(0);
    // Still loading, not signed out: ProtectedRoute redirects on the latter.
    expect(screen.getByText("loading")).toBeInTheDocument();

    await advance(1_000);
    expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
  });

  it("outlasts a 30-second deploy", async () => {
    const start = Date.now();
    mockFetch.mockImplementation(async () =>
      Date.now() - start < 30_000 ? refuse(502) : json(SIGNED_IN),
    );
    renderProbe();
    await advance(60_000);
    expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
  });

  it("gives up in the end rather than loading for ever", async () => {
    localStorage.setItem(RETURNING_KEY, "1");
    mockFetch.mockRejectedValue(new Error("network down"));
    renderProbe();
    await advance(60_000);
    expect(screen.getByText("signed-out")).toBeInTheDocument();
    // No answer is not a sign-out, so the next visit still waits for one.
    expect(localStorage.getItem(RETURNING_KEY)).toBe("1");

    const calls = mockFetch.mock.calls.length;
    await advance(120_000);
    expect(mockFetch).toHaveBeenCalledTimes(calls);
  });

  it("does not retry an answer that is a refusal", async () => {
    mockFetch.mockResolvedValue(refuse(429));
    renderProbe();
    await advance(60_000);
    expect(screen.getByText("signed-out")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("does not hold other requests back between attempts", async () => {
    mockFetch.mockRejectedValueOnce(new Error("network down"));
    renderProbe();
    await advance(0);

    mockFetch.mockResolvedValueOnce(json({}));
    await apiFetch("/api/v1/a", { auth: true });
    expect(callsTo("/a")).toHaveLength(1);
  });
});

describe("the access token", () => {
  it("is sent while fresh and renewed once, by however many requests, when due", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockResolvedValueOnce(json({}));
    await apiFetch("/api/v1/a", { auth: true });
    expect(callsTo("/a")[0][1].headers.Authorization).toBe("Bearer jwt-1");
    expect(callsTo("/session")).toHaveLength(1);

    const later = Date.now() + 14.5 * 60_000;
    jest.spyOn(Date, "now").mockReturnValue(later);
    mockFetch.mockImplementation(async (url) =>
      json(String(url).endsWith("/session") ? { ...SIGNED_IN, session: auth("jwt-2") } : {}),
    );
    await Promise.all([
      apiFetch("/api/v1/b", { auth: true }),
      apiFetch("/api/v1/c", { auth: true }),
    ]);

    expect(callsTo("/session")).toHaveLength(2);
    expect(callsTo("/b")[0][1].headers.Authorization).toBe("Bearer jwt-2");
    expect(callsTo("/c")[0][1].headers.Authorization).toBe("Bearer jwt-2");
  });

  it("ends the visit when the session has run out", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    jest.spyOn(Date, "now").mockReturnValue(Date.now() + 60 * 60_000);
    mockFetch.mockResolvedValue(json(NONE));
    await act(async () => {
      await apiFetch("/api/v1/a", { auth: true });
    });

    expect(screen.getByText("signed-out")).toBeInTheDocument();
    expect(callsTo("/a")[0][1].headers.Authorization).toBeUndefined();
  });

  it("does not end the visit when renewal only fails to connect", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockRejectedValueOnce(new Error("offline"));
    await act(() => checkSession());
    expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
  });
});

describe("signing out", () => {
  it("remembers the browser, and continuing needs one request", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockResolvedValueOnce(noContent());
    await click("logout");
    expect(await screen.findByText("remembered:Test")).toBeInTheDocument();
    expect(screen.getByText("signed-out")).toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
    expect(callsTo("/sign-out")).toHaveLength(1);

    mockFetch.mockResolvedValueOnce(json(SIGNED_IN));
    await act(async () => {
      await continueSession();
    });
    expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
  });

  it("forgets the browser when asked", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockResolvedValueOnce(noContent());
    await click("forget");
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(screen.getByText("remembered:none")).toBeInTheDocument();
    expect(callsTo("/sign-out?forget=true")).toHaveLength(1);
  });

  it("never offers to continue as a platform admin", async () => {
    const admin = { ...testUser, roles: [Role.USER, Role.ADMIN] };
    renderWith({ ...SIGNED_IN, session: auth("jwt-1", admin) });
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockResolvedValueOnce(noContent());
    await click("logout");
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(screen.getByText("remembered:none")).toBeInTheDocument();
  });

  it("stays signed in when the server could not be told", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockRejectedValueOnce(new Error("offline"));
    await click("logout");
    expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
  });

  it("is not undone by a renewal that was already on its way", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    let answerLate: (response: Response) => void = () => {};
    mockFetch.mockReturnValueOnce(new Promise<Response>((resolve) => (answerLate = resolve)));
    const renewal = checkSession();
    mockFetch.mockResolvedValueOnce(noContent());
    await click("logout");
    await screen.findByText("signed-out");

    await act(async () => {
      answerLate(json(SIGNED_IN));
      await renewal;
    });
    expect(screen.getByText("signed-out")).toBeInTheDocument();
  });
});

describe("other tabs", () => {
  it("sign out together", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    mockFetch.mockResolvedValue(json(REMEMBERED));
    const otherTab = new FakeChannel("cv_auth");
    act(() => otherTab.postMessage("signed-out"));

    // At once, before the server has answered.
    expect(screen.getByText("signed-out")).toBeInTheDocument();
    expect(await screen.findByText("remembered:Test")).toBeInTheDocument();
  });

  it("are told when this one signs out", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");
    const otherTab = new FakeChannel("cv_auth");
    const heard = jest.fn();
    otherTab.onmessage = (event) => heard(event.data);

    mockFetch.mockResolvedValueOnce(noContent());
    await click("logout");
    await waitFor(() => expect(heard).toHaveBeenCalledWith("signed-out"));
  });

  it("switch account together, so a page never shows one person and acts as another", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("signed-in:test@campus.com");

    const other = { ...testUser, id: 2, email: "other@campus.com" };
    mockFetch.mockResolvedValue(json({ ...SIGNED_IN, session: auth("jwt-9", other) }));
    act(() => new FakeChannel("cv_auth").postMessage("signed-in"));
    expect(await screen.findByText("signed-in:other@campus.com")).toBeInTheDocument();
  });
});

describe("editing the account", () => {
  it("refreshUser re-reads it", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("name:Test");
    mockFetch.mockResolvedValueOnce(json({ ...testUser, name: "Renamed" }));
    await click("refresh");
    expect(await screen.findByText("name:Renamed")).toBeInTheDocument();
  });

  it("refreshUser does nothing while signed out", async () => {
    renderWith(NONE);
    await screen.findByText("signed-out");
    await click("refresh");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("applyUser adopts a response the caller already has", async () => {
    renderWith(SIGNED_IN);
    await screen.findByText("name:Test");
    await click("apply");
    expect(await screen.findByText("name:Applied")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
