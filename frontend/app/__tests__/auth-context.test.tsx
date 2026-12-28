import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "@/app/lib/auth-context";
import { Role, type User } from "@/app/types";
import * as userLib from "@/app/lib/user";
import { ApiError, setToken, clearToken } from "@/app/lib/api";

jest.mock("@/app/lib/user");

const mockedUserLib = userLib as jest.Mocked<typeof userLib>;

const testUser: User = {
  id: 1,
  name: "Test",
  email: "test@campus.com",
  roles: [Role.USER],
  createdAt: "2026-01-01T00:00:00Z",
    emailVerified: true,
    authProvider: "LOCAL",
};

function Probe() {
  const { user, loading, isAuthenticated, login, logout, refreshUser, applyUser } = useAuth();
  if (loading) return <p>loading</p>;
  return (
    <div>
      <p>{isAuthenticated ? `signed-in:${user?.email}` : "signed-out"}</p>
      <p>name:{user?.name ?? "none"}</p>
      <button onClick={() => login("test@campus.com", "password123")}>login</button>
      <button onClick={logout}>logout</button>
      <button onClick={() => void refreshUser()}>refresh</button>
      <button onClick={() => applyUser({ ...testUser, name: "Applied" })}>apply</button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    clearToken();
  });

  it("starts signed out when no token is stored", async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(mockedUserLib.me).not.toHaveBeenCalled();
  });

  it("restores the session from a stored token via /me", async () => {
    setToken("stored-jwt");
    mockedUserLib.me.mockResolvedValueOnce(testUser);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    expect(await screen.findByText("signed-in:test@campus.com")).toBeInTheDocument();
  });

  // The backend answers 403 for a bad or expired token, not 401.
  it.each([401, 403])("clears the token when the stored token is rejected with %i", async (status) => {
    setToken("expired-jwt");
    mockedUserLib.me.mockRejectedValueOnce(new ApiError(status, ""));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(localStorage.getItem("cv_jwt")).toBeNull();
    expect(mockedUserLib.me).toHaveBeenCalledTimes(1);
  });

  /*
   * BUG-072. A deploy takes the API down for about 30 seconds, and every page
   * loaded in that window used to delete the visitor's login.
   */
  describe("when the API is unreachable", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
    const renderProbe = () =>
      render(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );

    it.each([
      ["a 500", new ApiError(500, "")],
      ["a 502", new ApiError(502, "")],
      ["a 503", new ApiError(503, "")],
      ["a 504", new ApiError(504, "")],
      ["a network failure", new TypeError("Failed to fetch")],
    ])("keeps the login through %s and signs in when it recovers", async (_name, error) => {
      setToken("good-jwt");
      mockedUserLib.me.mockRejectedValueOnce(error).mockResolvedValueOnce(testUser);

      renderProbe();
      await advance(0);
      // Still loading, not signed out: ProtectedRoute redirects on the latter.
      expect(screen.getByText("loading")).toBeInTheDocument();
      expect(localStorage.getItem("cv_jwt")).toBe("good-jwt");

      await advance(1_000);
      expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
    });

    it("outlasts a 30-second deploy", async () => {
      setToken("good-jwt");
      const start = Date.now();
      mockedUserLib.me.mockImplementation(async () => {
        if (Date.now() - start < 30_000) throw new ApiError(502, "");
        return testUser;
      });

      renderProbe();
      await advance(60_000);

      expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
    });

    it("stops retrying in the end, and still keeps the login for the next visit", async () => {
      setToken("good-jwt");
      mockedUserLib.me.mockRejectedValue(new ApiError(503, ""));

      renderProbe();
      await advance(60_000);
      expect(screen.getByText("signed-out")).toBeInTheDocument();
      expect(localStorage.getItem("cv_jwt")).toBe("good-jwt");

      const calls = mockedUserLib.me.mock.calls.length;
      await advance(120_000);
      expect(mockedUserLib.me).toHaveBeenCalledTimes(calls);
    });

    it("clears the login if the API comes back and rejects it", async () => {
      setToken("expired-jwt");
      mockedUserLib.me
        .mockRejectedValueOnce(new ApiError(502, ""))
        .mockRejectedValueOnce(new ApiError(403, ""));

      renderProbe();
      await advance(1_000);

      expect(screen.getByText("signed-out")).toBeInTheDocument();
      expect(localStorage.getItem("cv_jwt")).toBeNull();
    });

    it("stops retrying once the page is gone", async () => {
      setToken("good-jwt");
      mockedUserLib.me.mockRejectedValue(new ApiError(502, ""));

      const { unmount } = renderProbe();
      await advance(0);
      unmount();
      await advance(60_000);

      expect(mockedUserLib.me).toHaveBeenCalledTimes(1);
    });

    it("does not let an old token's rejection undo a sign-in made meanwhile", async () => {
      setToken("old-jwt");
      let rejectOld: (e: Error) => void = () => {};
      mockedUserLib.me.mockReturnValueOnce(new Promise((_, reject) => (rejectOld = reject)));
      mockedUserLib.login.mockImplementationOnce(async () => {
        setToken("new-jwt");
        return testUser;
      });
      function Login() {
        const { login } = useAuth();
        return <button onClick={() => void login("a@b.com", "x")}>early login</button>;
      }

      render(
        <AuthProvider>
          <Probe />
          <Login />
        </AuthProvider>
      );
      await act(async () => screen.getByRole("button", { name: "early login" }).click());
      expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();

      await act(async () => rejectOld(new ApiError(403, "")));
      expect(localStorage.getItem("cv_jwt")).toBe("new-jwt");
      expect(screen.getByText("signed-in:test@campus.com")).toBeInTheDocument();
    });
  });

  it("login sets the user; logout clears user and token", async () => {
    mockedUserLib.login.mockResolvedValueOnce(testUser);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await screen.findByText("signed-out");

    await userEvent.click(screen.getByRole("button", { name: "login" }));
    expect(await screen.findByText("signed-in:test@campus.com")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() => {
      expect(screen.getByText("signed-out")).toBeInTheDocument();
      expect(localStorage.getItem("cv_jwt")).toBeNull();
    });
  });

  /*
   * `user` is fetched once, on mount. Everything below exists because the
   * profile editor can change the account after that -- renaming yourself
   * would otherwise leave the navbar and the profile header showing the old
   * name until a reload.
   */

  it("refreshUser re-reads the account and replaces the stored user", async () => {
    setToken("stored-jwt");
    mockedUserLib.me.mockResolvedValueOnce(testUser);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(await screen.findByText("name:Test")).toBeInTheDocument();

    mockedUserLib.me.mockResolvedValueOnce({ ...testUser, name: "Renamed" });
    await userEvent.click(screen.getByRole("button", { name: "refresh" }));

    expect(await screen.findByText("name:Renamed")).toBeInTheDocument();
  });

  it("refreshUser does nothing without a token", async () => {
    // Calling /me unauthenticated just 403s, and signing someone out over a
    // failed refresh would be a worse outcome than a stale name.
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await screen.findByText("signed-out");

    await userEvent.click(screen.getByRole("button", { name: "refresh" }));

    expect(mockedUserLib.me).not.toHaveBeenCalled();
    expect(screen.getByText("signed-out")).toBeInTheDocument();
  });

  it("applyUser adopts an already-fetched account without another request", async () => {
    // The cheaper path, for a caller that already holds the PATCH response.
    setToken("stored-jwt");
    mockedUserLib.me.mockResolvedValueOnce(testUser);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(await screen.findByText("name:Test")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "apply" }));

    expect(await screen.findByText("name:Applied")).toBeInTheDocument();
    expect(mockedUserLib.me).toHaveBeenCalledTimes(1);
  });
});
