import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AuthModal from "@/app/components/auth-components/AuthModal";
import { ApiError } from "@/app/lib/api";
import { AuthModalProvider, useAuthModal } from "@/app/lib/auth-modal-context";
import type { RememberedAccount } from "@/app/types";

const mockTakeToken = jest.fn();
const mockRequestCode = jest.fn();
const mockVerifyCode = jest.fn();
const mockCompleteSignup = jest.fn();
const mockContinue = jest.fn();
const mockLogout = jest.fn();
let mockSession = { loading: false, isAuthenticated: false };
let mockRemembered: RememberedAccount | null = null;

jest.mock("@/app/hooks/useTurnstile", () => ({ useTurnstile: () => mockTakeToken }));
jest.mock("@/app/lib/auth-context", () => ({
  useAuth: () => ({ remembered: mockRemembered, logout: mockLogout, ...mockSession }),
}));
jest.mock("@/app/lib/session", () => ({
  continueSession: () => mockContinue(),
  checkSession: jest.fn(),
  getSession: () => ({ status: "none" }),
}));
jest.mock("@/app/lib/user", () => ({
  requestCode: (...args: unknown[]) => mockRequestCode(...args),
  verifyCode: (...args: unknown[]) => mockVerifyCode(...args),
  completeSignup: (...args: unknown[]) => mockCompleteSignup(...args),
  googleSignIn: jest.fn(),
}));

// NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset under test, so GoogleAuthButton renders
// its "not configured" notice, which keeps these tests off the network.

const apiError = (status: number, message: string) => new ApiError(status, JSON.stringify({ message }));

function Harness({ title }: { title?: string }) {
  const { openAuth } = useAuthModal();
  return (
    <button type="button" onClick={() => openAuth(title)}>
      trigger
    </button>
  );
}

let user = userEvent.setup();
const click = (name: string | RegExp) => user.click(screen.getByRole("button", { name }));

async function open(title?: string) {
  render(
    <AuthModalProvider>
      <Harness title={title} />
      <AuthModal />
    </AuthModalProvider>,
  );
  await click("trigger");
}

async function reachCodeStep(email = "sam@campus.com") {
  await open();
  await user.type(screen.getByLabelText("Email"), email);
  await click("Email me a code");
  await screen.findByRole("heading", { name: "Check your email" });
}

const dialog = () => screen.queryByRole("dialog");

beforeEach(() => {
  jest.resetAllMocks();
  user = userEvent.setup();
  mockRemembered = null;
  mockSession = { loading: false, isAuthenticated: false };
  mockTakeToken.mockResolvedValue("turnstile-token");
  mockRequestCode.mockResolvedValue({ challengeId: "c-1", resendAfterSeconds: 30 });
});

describe("the card", () => {
  it("opens with the caller's headline and names itself with it", async () => {
    await open("Sign in to save events");
    const heading = screen.getByRole("heading", { name: "Sign in to save events" });
    expect(dialog()).toHaveAttribute("aria-modal", "true");
    expect(dialog()).toHaveAttribute("aria-labelledby", heading.id);
  });

  it("closes on the X, and on Escape even when focus has left the card", async () => {
    await open();
    await click("Close");
    expect(dialog()).not.toBeInTheDocument();

    await click("trigger");
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("{Escape}");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("never asks for a password", async () => {
    await open();
    expect(document.querySelector('input[type="password"]')).toBeNull();
  });
});

describe("opened before the session is known", () => {
  it("steps aside and carries on when the person turns out to be signed in", async () => {
    mockSession = { loading: true, isAuthenticated: false };
    const onSignedIn = jest.fn();
    const Early = () => {
      const { openAuth } = useAuthModal();
      return <button onClick={() => openAuth("Sign up to follow", { onSignedIn })}>follow</button>;
    };
    const page = () => (
      <AuthModalProvider>
        <Early />
        <AuthModal />
      </AuthModalProvider>
    );
    const { rerender } = render(page());
    await click("follow");
    expect(dialog()).toBeInTheDocument();

    mockSession = { loading: false, isAuthenticated: true };
    rerender(page());
    expect(dialog()).not.toBeInTheDocument();
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });
});

describe("the email step", () => {
  it("names a bad address without sending anything", async () => {
    await open();
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await click("Email me a code");
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(mockRequestCode).not.toHaveBeenCalled();
  });

  it("suggests a correction, which fills in on click", async () => {
    await open();
    await user.type(screen.getByLabelText("Email"), "sam@gmial.com");
    await user.click(await screen.findByRole("button", { name: "gmail.com" }));
    expect(screen.getByLabelText("Email")).toHaveValue("sam@gmail.com");
  });

  it("never blocks on a suggestion", async () => {
    await reachCodeStep("sam@gmial.com");
    expect(mockRequestCode).toHaveBeenCalledWith("sam@gmial.com", "turnstile-token");
    // And repeats it, for someone who was too quick to see it.
    expect(screen.getByRole("button", { name: "gmail.com" })).toBeInTheDocument();
  });

  it("asks the server anyway when Turnstile gave nothing, and explains a refusal", async () => {
    mockTakeToken.mockResolvedValue(null);
    mockRequestCode.mockRejectedValue(apiError(400, "We could not confirm you are human."));
    await open();
    await user.type(screen.getByLabelText("Email"), "sam@campus.com");
    await click("Email me a code");

    expect(mockRequestCode).toHaveBeenCalledWith("sam@campus.com", null);
    expect(await screen.findByRole("alert")).toHaveTextContent(/blocking our bot check/);
  });

  it("shows the server's reason, not raw JSON", async () => {
    mockRequestCode.mockRejectedValue(apiError(429, "Too many codes were sent to this address."));
    await open();
    await user.type(screen.getByLabelText("Email"), "sam@campus.com");
    await click("Email me a code");
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many codes were sent to this address.");
  });
});

describe("the code step", () => {
  it("shows the address and signs in as soon as six digits are there", async () => {
    mockVerifyCode.mockResolvedValue(null);
    await reachCodeStep();
    expect(screen.getByText("sam@campus.com")).toBeInTheDocument();

    const field = screen.getByLabelText("Code");
    expect(field).toHaveAttribute("autocomplete", "one-time-code");
    await user.click(field);
    await user.paste(" 123 456 ");

    expect(mockVerifyCode).toHaveBeenCalledTimes(1);
    expect(mockVerifyCode).toHaveBeenCalledWith("c-1", "123456");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("clears a wrong code and says so", async () => {
    mockVerifyCode.mockRejectedValue(apiError(401, "That code is wrong or has expired."));
    await reachCodeStep();
    await user.type(screen.getByLabelText("Code"), "000000");
    expect(await screen.findByText("That code is wrong or has expired.")).toBeInTheDocument();
    expect(screen.getByLabelText("Code")).toHaveValue("");
  });

  it("goes back to change the email, keeping what was typed", async () => {
    await reachCodeStep();
    await click("Wrong email? Change it");
    expect(screen.getByLabelText("Email")).toHaveValue("sam@campus.com");
  });

  it("sends a platform admin back to the Google button", async () => {
    mockVerifyCode.mockRejectedValue(apiError(403, "This is a platform admin account. Admins can only sign in with Google."));
    await reachCodeStep();
    await user.type(screen.getByLabelText("Code"), "123456");
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("This is a platform admin account. Admins can only sign in with Google.");
  });

  it("points at the Junk folder as soon as the code is sent", async () => {
    await reachCodeStep();
    expect(screen.getByText(/Check your Junk folder/)).toHaveTextContent(
      "The code comes from no-reply@campusvibe-mcgill.com.",
    );
  });

  it("unlocks resend after 30 seconds, with the reminder", async () => {
    await reachCodeStep();
    jest.useFakeTimers();
    try {
      // Re-enter the step so its countdown runs on the fake clock.
      fireEvent.click(screen.getByRole("button", { name: "Wrong email? Change it" }));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
      });

      for (let second = 0; second < 29; second++) act(() => jest.advanceTimersByTime(1000));
      expect(screen.getByRole("button", { name: "Resend code in 1s" })).toBeDisabled();
      expect(screen.queryByText(/Still nothing/)).not.toBeInTheDocument();

      act(() => jest.advanceTimersByTime(1000));
      expect(
        screen.getByText("Still nothing? Check the spelling above, then your spam folder."),
      ).toBeInTheDocument();

      mockRequestCode.mockResolvedValue({ challengeId: "c-2", resendAfterSeconds: 30 });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Resend code" }));
      });
      expect(screen.getByRole("button", { name: "Resend code in 30s" })).toBeDisabled();
      expect(screen.queryByText(/Still nothing/)).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
    // The new code is what gets checked from here on.
    mockVerifyCode.mockResolvedValue(null);
    await user.type(screen.getByLabelText("Code"), "654321");
    expect(mockVerifyCode).toHaveBeenCalledWith("c-2", "654321");
  });
});

describe("the name step", () => {
  beforeEach(() => mockVerifyCode.mockResolvedValue("signup-token"));

  async function reachNameStep() {
    await reachCodeStep();
    await user.type(screen.getByLabelText("Code"), "123456");
    await screen.findByLabelText("Name");
  }

  it("appears for a new person only, and creates the account", async () => {
    await reachNameStep();
    await click("Create account");
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    expect(mockCompleteSignup).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), " Sam ");
    await click("Create account");
    expect(mockCompleteSignup).toHaveBeenCalledWith("signup-token", "Sam");
    expect(dialog()).not.toBeInTheDocument();
  });

  it("starts over when it took too long", async () => {
    mockCompleteSignup.mockRejectedValue(apiError(401, "This took too long."));
    await reachNameStep();
    await user.type(screen.getByLabelText("Name"), "Sam");
    await click("Create account");
    expect(await screen.findByLabelText("Email")).toHaveValue("sam@campus.com");
    expect(screen.getByRole("alert")).toHaveTextContent("This took too long.");
  });
});

describe("a remembered browser", () => {
  beforeEach(() => {
    mockRemembered = { name: "Sam", email: "sam@campus.com" };
  });

  it("continues without a code", async () => {
    mockContinue.mockResolvedValue(true);
    await open();
    await click("Continue as Sam");
    expect(mockRequestCode).not.toHaveBeenCalled();
    expect(dialog()).not.toBeInTheDocument();
  });

  it("falls back to the email step when no longer remembered", async () => {
    mockContinue.mockResolvedValue(false);
    await open();
    await click("Continue as Sam");
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/signed out for a while/);
  });

  it("offers another account, and forgetting this one", async () => {
    await open();
    await click("Use another account");
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    await click("Close");

    await click("trigger");
    await click("Forget this account on this device");
    expect(mockLogout).toHaveBeenCalledWith({ forget: true });
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});
