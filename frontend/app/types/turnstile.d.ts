// The part of Cloudflare Turnstile this app calls, loaded at runtime from
// https://challenges.cloudflare.com/turnstile/v0/api.js.

export type TurnstileOptions = {
  sitekey: string;
  /** `interaction-only` keeps the widget invisible unless it needs a click. */
  appearance?: "always" | "execute" | "interaction-only";
  size?: "normal" | "flexible" | "compact";
  theme?: "auto" | "light" | "dark";
  callback?: (token: string) => void;
  /** Returning true tells Turnstile the error was handled. */
  "error-callback"?: (code: string) => boolean | void;
  "expired-callback"?: () => void;
  "before-interactive-callback"?: () => void;
  "after-interactive-callback"?: () => void;
};

export type Turnstile = {
  render(container: HTMLElement, options: TurnstileOptions): string | undefined;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}
