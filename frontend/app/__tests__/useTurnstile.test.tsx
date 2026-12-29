import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { useTurnstile } from "@/app/hooks/useTurnstile";
import type { TurnstileOptions } from "@/app/types/turnstile";

let options: TurnstileOptions;
let takeToken: () => Promise<string | null>;
const reset = jest.fn();

function Harness() {
  const ref = useRef<HTMLDivElement | null>(null);
  const take = useTurnstile(ref);
  // Handed out for the test to call, as an event handler would.
  takeToken = take;
  return <div ref={ref} />;
}

beforeEach(() => {
  jest.useFakeTimers();
  reset.mockReset();
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site-key";
  window.turnstile = {
    render: (_container, given) => {
      options = given;
      return "widget";
    },
    reset,
    remove: jest.fn(),
  };
});

afterEach(() => {
  jest.useRealTimers();
  delete window.turnstile;
  delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  document.head.innerHTML = "";
});

async function settledValue(promise: Promise<string | null>) {
  let value: string | null | "pending" = "pending";
  void promise.then((v) => (value = v));
  await act(async () => {});
  return value;
}

it("hands each token over once and starts on the next", async () => {
  render(<Harness />);
  options.callback?.("first");
  expect(await takeToken()).toBe("first");
  expect(reset).toHaveBeenCalledWith("widget");

  const next = takeToken();
  expect(await settledValue(next)).toBe("pending");
  options.callback?.("second");
  expect(await next).toBe("second");
});

it("gives up after ten seconds of silence", async () => {
  render(<Harness />);
  const token = takeToken();
  act(() => jest.advanceTimersByTime(9_999));
  expect(await settledValue(token)).toBe("pending");
  act(() => jest.advanceTimersByTime(1));
  expect(await token).toBeNull();
});

it("waits as long as it takes once Cloudflare asks for a click", async () => {
  render(<Harness />);
  const token = takeToken();
  options["before-interactive-callback"]?.();
  act(() => jest.advanceTimersByTime(60_000));
  expect(await settledValue(token)).toBe("pending");
  options.callback?.("clicked");
  expect(await token).toBe("clicked");
});

it("resolves to nothing when the widget errors or the script is blocked", async () => {
  const { unmount } = render(<Harness />);
  options["error-callback"]?.("300010");
  expect(await takeToken()).toBeNull();
  unmount();

  delete window.turnstile;
  render(<Harness />);
  const token = takeToken();
  document.querySelector("script")?.dispatchEvent(new Event("error"));
  expect(await token).toBeNull();
});
