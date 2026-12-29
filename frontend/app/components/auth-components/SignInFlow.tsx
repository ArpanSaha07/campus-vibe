"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { useTurnstile } from "@/app/hooks/useTurnstile";
import { ApiError } from "@/app/lib/api";
import { parseApiError } from "@/app/lib/auth-errors";
import { AUTH_MODAL_TITLE_ID } from "@/app/lib/auth-modal-context";
import { checkSession, continueSession, getSession } from "@/app/lib/session";
import { completeSignup, requestCode, verifyCode } from "@/app/lib/user";
import { suggestEmail, validateEmail } from "@/app/lib/validators/emailValidator";
import AuthDivider from "@/app/components/auth-components/AuthDivider";
import AuthTextField from "@/app/components/auth-components/AuthTextField";
import GoogleAuthButton from "@/app/components/auth-components/GoogleAuthButton";
import NightButton from "@/app/components/night/NightButton";

// One path for signing in and signing up: email, then the code, then a name for
// new people. Nobody has to know whether they already have an account, and no
// account exists until the code is accepted (ADR-031).

type Step =
  | { name: "remembered" }
  | { name: "email" }
  | { name: "code"; challengeId: string; resendAfterSeconds: number }
  | { name: "name"; signupToken: string };

const linkClasses =
  "cursor-pointer font-bold text-neon-yellow hover:underline disabled:cursor-not-allowed disabled:text-haze-200 disabled:no-underline";

const BLOCKED =
  "Something in your browser is blocking our bot check, often an ad blocker. " +
  "Turn it off for this page and reload, or continue with Google.";

export default function SignInFlow({
  title,
  onSuccess,
}: {
  title?: string;
  onSuccess: () => void;
}) {
  const { remembered } = useAuth();
  const [step, setStep] = useState<Step>(remembered ? { name: "remembered" } : { name: "email" });
  // Kept here so going back from the code step finds the address as typed.
  const [email, setEmail] = useState("");
  /** Carried back to the email step when a later one has to start over. */
  const [notice, setNotice] = useState("");

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const takeToken = useTurnstile(turnstileRef);

  useEffect(() => {
    // The check on page load may have failed, and the cookie may be fine.
    if (getSession().status !== "unknown") return;
    void checkSession().then(() => {
      const { status } = getSession();
      if (status === "signed-in") onSuccess();
      // Only from the email step, and only if nothing has been typed.
      if (status === "remembered") {
        setStep((current) => (current.name === "email" ? { name: "remembered" } : current));
      }
    });
    // Once, on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function sendCode(address: string) {
    const token = await takeToken();
    try {
      const sent = await requestCode(address, token);
      setNotice("");
      setStep({ name: "code", ...sent });
    } catch (err) {
      // Without a token, a 400 means the server reached Cloudflare and this
      // browser did not.
      if (token === null && err instanceof ApiError && err.status === 400) throw new Error(BLOCKED);
      throw err;
    }
  }

  function startOver(message = "") {
    setNotice(message);
    setStep({ name: "email" });
  }

  return (
    <div className="flex flex-col gap-4">
      {step.name === "remembered" && remembered && (
        <RememberedStep onSuccess={onSuccess} onOther={startOver} />
      )}
      {(step.name === "email" || (step.name === "remembered" && !remembered)) && (
        <EmailStep
          title={title}
          email={email}
          onEmailChange={setEmail}
          notice={notice}
          onSend={sendCode}
          onSuccess={onSuccess}
        />
      )}
      {step.name === "code" && (
        <CodeStep
          // A new code is a new step: empty field, countdown from the top.
          key={step.challengeId}
          email={email.trim()}
          challengeId={step.challengeId}
          resendAfterSeconds={step.resendAfterSeconds}
          onResend={() => sendCode(email.trim())}
          onChangeEmail={(corrected) => {
            if (corrected) setEmail(corrected);
            startOver();
          }}
          onRefused={startOver}
          onNameNeeded={(signupToken) => setStep({ name: "name", signupToken })}
          onSuccess={onSuccess}
        />
      )}
      {step.name === "name" && (
        <NameStep signupToken={step.signupToken} onExpired={startOver} onSuccess={onSuccess} />
      )}

      {/* Outside the steps because both sending and resending need it. Empty
          unless Cloudflare wants a click. */}
      <div ref={turnstileRef} className="empty:hidden" />
    </div>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h2
      id={AUTH_MODAL_TITLE_ID}
      className="font-neon text-[25px] leading-[1.12] font-bold text-balance break-words lg:text-3xl"
    >
      {children}
    </h2>
  );
}

function FormError({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-base text-neon-red">
      {children}
    </p>
  );
}

// --- continue as -------------------------------------------------------------

function RememberedStep({
  onSuccess,
  onOther,
}: {
  onSuccess: () => void;
  onOther: (message?: string) => void;
}) {
  const { remembered, logout } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!remembered) return null;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(parseApiError(err, "That did not work. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  const resume = () =>
    run(async () => {
      if (await continueSession()) onSuccess();
      else onOther("You have been signed out for a while. Enter your email for a new code.");
    });

  const forget = () =>
    run(async () => {
      await logout({ forget: true });
      onOther();
    });

  return (
    <div className="flex flex-col gap-4">
      <Heading>Welcome back</Heading>
      <FormError>{error}</FormError>
      <NightButton size="lg" className="w-full" onClick={resume} disabled={busy}>
        <span className="truncate">Continue as {remembered.name}</span>
      </NightButton>
      <p className="text-center break-all text-haze-200">{remembered.email}</p>
      <NightButton
        tone="ghost"
        size="lg"
        className="w-full"
        onClick={() => onOther()}
        disabled={busy}
      >
        Use another account
      </NightButton>
      <p className="text-center">
        <button type="button" onClick={forget} disabled={busy} className={linkClasses}>
          Forget this account on this device
        </button>
      </p>
    </div>
  );
}

// --- 1. email ----------------------------------------------------------------

function EmailStep({
  title,
  email,
  onEmailChange,
  notice,
  onSend,
  onSuccess,
}: {
  title?: string;
  email: string;
  onEmailChange: (email: string) => void;
  notice: string;
  onSend: (email: string) => Promise<void>;
  onSuccess: () => void;
}) {
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState(notice);
  const [sending, setSending] = useState(false);
  // One path does both, so this only changes the wording. It is here because
  // people look for the word that fits them and stop when they do not see it.
  const [returning, setReturning] = useState(!title?.startsWith("Sign up"));
  const purpose = title?.replace(/^Sign (up|in)/, "") ?? " to CampusVibe";

  // Offered after a pause in typing, not on blur. Blur happens as the mouse goes
  // down on Continue, and a line appearing then would move the button away from
  // under it.
  const [settled, setSettled] = useState(email);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(email), 500);
    return () => clearTimeout(timer);
  }, [email]);
  const suggestion = settled === email ? suggestEmail(email) : undefined;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validateEmail(email) ?? "";
    setFieldError(problem);
    setFormError("");
    if (problem) return;

    setSending(true);
    try {
      await onSend(email.trim());
    } catch (err) {
      setFormError(parseApiError(err, "We could not send a code. Try again in a moment."));
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Heading>{`${returning ? "Sign in" : "Sign up"}${purpose}`}</Heading>

      <GoogleAuthButton text="continue_with" onSuccess={onSuccess} disabled={sending} />
      <AuthDivider />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <AuthTextField
          label="Email"
          placeholder="you@mail.mcgill.ca"
          type="email"
          value={email}
          onChange={onEmailChange}
          error={fieldError}
          autoComplete="email"
          disabled={sending}
          autoFocus
          hint={
            suggestion && (
              <Suggestion address={suggestion} onAccept={() => onEmailChange(suggestion)} />
            )
          }
        />
        <FormError>{formError}</FormError>
        <NightButton type="submit" size="lg" className="w-full" disabled={sending}>
          {sending ? "Sending your code..." : "Email me a code"}
        </NightButton>
      </form>

      <p className="text-center">
        {returning ? "New to CampusVibe?" : "Already have an account?"}{" "}
        <button type="button" onClick={() => setReturning(!returning)} className={`${linkClasses} min-h-11`}>
          {returning ? "Sign up" : "Sign in"}
        </button>
      </p>
    </div>
  );
}

function Suggestion({ address, onAccept }: { address: string; onAccept: () => void }) {
  return (
    <span role="status">
      Did you mean{" "}
      <button type="button" onClick={onAccept} className={linkClasses}>
        {address.slice(address.lastIndexOf("@") + 1)}
      </button>
      ?
    </span>
  );
}

// --- 2. code -----------------------------------------------------------------

function CodeStep({
  email,
  challengeId,
  resendAfterSeconds,
  onResend,
  onChangeEmail,
  onRefused,
  onNameNeeded,
  onSuccess,
}: {
  email: string;
  challengeId: string;
  resendAfterSeconds: number;
  onResend: () => Promise<void>;
  onChangeEmail: (corrected?: string) => void;
  onRefused: (message: string) => void;
  onNameNeeded: (signupToken: string) => void;
  onSuccess: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"checking" | "sending" | null>(null);
  const [wait, setWait] = useState(resendAfterSeconds);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // Someone who pressed Enter quickly never saw this on the first step.
  const suggestion = suggestEmail(email);

  async function check(value: string) {
    setBusy("checking");
    setError("");
    try {
      const signupToken = await verifyCode(challengeId, value);
      if (signupToken) onNameNeeded(signupToken);
      else onSuccess();
    } catch (err) {
      const message = parseApiError(err, "We could not check that code. Try again.");
      // A platform admin, who has to use the Google button on the first step.
      if (err instanceof ApiError && err.status === 403) return onRefused(message);
      setError(message);
      setCode("");
      setBusy(null);
    }
  }

  function handleChange(value: string) {
    // Pasted codes arrive with spaces around or inside them.
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !busy) void check(digits);
  }

  async function resend() {
    setBusy("sending");
    setError("");
    try {
      await onResend();
    } catch (err) {
      setError(parseApiError(err, "We could not send a new code. Try again in a moment."));
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Heading>Check your email</Heading>
      <p className="-mb-2 text-center text-haze-200">We sent a 6-digit code to</p>
      <p className="text-center text-lg font-semibold break-all">{email}</p>
      <div className="-mt-2 text-center text-haze-200">
        {suggestion && (
          <p>
            <Suggestion address={suggestion} onAccept={() => onChangeEmail(suggestion)} />
          </p>
        )}
        <button type="button" onClick={() => onChangeEmail()} className={linkClasses}>
          Wrong email? Change it
        </button>
      </div>

      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          if (code.length === 6) void check(code);
          else setError("Enter all 6 digits");
        }}
      >
        <AuthTextField
          label="Code"
          value={code}
          onChange={handleChange}
          error={error}
          // Lets a phone offer the code straight from the message.
          autoComplete="one-time-code"
          inputMode="numeric"
          className="text-center text-2xl tracking-[0.4em]"
          autoFocus
        />
        <NightButton type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === "checking" ? "Checking..." : "Continue"}
        </NightButton>
      </form>

      <p className="text-center text-haze-200">
        Using a McGill email? Check your Junk folder. The code comes from{" "}
        <span className="inline-block">no-reply@campusvibe-mcgill.com</span>.
      </p>
      <div role="status" className="text-center text-haze-200">
        {wait <= 0 && <p>Still nothing? Check the spelling above, then your spam folder.</p>}
      </div>
      <p className="text-center">
        <button
          type="button"
          onClick={resend}
          disabled={wait > 0 || busy !== null}
          className={linkClasses}
        >
          {busy === "sending"
            ? "Sending..."
            : wait > 0
              ? `Resend code in ${wait}s`
              : "Resend code"}
        </button>
      </p>
    </div>
  );
}

// --- 3. name -----------------------------------------------------------------

function NameStep({
  signupToken,
  onExpired,
  onSuccess,
}: {
  signupToken: string;
  onExpired: (message: string) => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required");
    setSaving(true);
    setError("");
    try {
      await completeSignup(signupToken, name.trim());
      onSuccess();
    } catch (err) {
      const message = parseApiError(err, "We could not create your account. Try again.");
      if (err instanceof ApiError && (err.status === 401 || err.status === 409)) {
        return onExpired(message);
      }
      setError(message);
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Heading>What should we call you?</Heading>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <AuthTextField
          label="Name"
          value={name}
          onChange={setName}
          error={error}
          autoComplete="name"
          maxLength={80}
          disabled={saving}
          autoFocus
        />
        <NightButton type="submit" size="lg" className="w-full" disabled={saving}>
          {saving ? "Creating your account..." : "Create account"}
        </NightButton>
      </form>
    </div>
  );
}
