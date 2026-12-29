"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** How long to wait for a token before sending the request without one. */
const PATIENCE_MS = 10_000;

/**
 * The Cloudflare bot check behind a code request (ADR-031).
 *
 * `takeToken` waits for a token and hands it over once, then starts on the next,
 * because Cloudflare accepts each only once. It resolves to null when none is
 * coming: the script is blocked, or Cloudflare is down. The request goes out
 * anyway, since **only the server can tell those two apart**, and it refuses the
 * first.
 *
 * @param containerRef an element that stays mounted while tokens are needed. It
 *                     stays empty unless Cloudflare wants a click.
 */
export function useTurnstile(containerRef: RefObject<HTMLDivElement | null>) {
  const widgetId = useRef<string | undefined>(undefined);
  const token = useRef<string | null>(null);
  const failed = useRef(false);
  /** Cloudflare is waiting for a click, so the person gets all the time they need. */
  const interactive = useRef(false);
  const waiting = useRef<((token: string | null) => void) | null>(null);

  useEffect(() => {
    const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const container = containerRef.current;
    let cancelled = false;

    function settle(value: string | null) {
      token.current = value;
      failed.current = value === null;
      interactive.current = false;
      waiting.current?.(value);
    }

    if (!sitekey || !container) {
      settle(null);
      return;
    }

    function render() {
      if (cancelled || widgetId.current || !window.turnstile || !container || !sitekey) return;
      widgetId.current = window.turnstile.render(container, {
        sitekey,
        appearance: "interaction-only",
        size: "flexible",
        theme: "light",
        callback: settle,
        "error-callback": () => {
          settle(null);
          return true;
        },
        // Turnstile fetches a fresh one by itself.
        "expired-callback": () => {
          token.current = null;
        },
        "before-interactive-callback": () => {
          interactive.current = true;
        },
        "after-interactive-callback": () => {
          interactive.current = false;
        },
      });
    }

    const onError = () => settle(null);
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (window.turnstile) {
      render();
    } else {
      if (!script) {
        script = document.createElement("script");
        script.src = SCRIPT;
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", render);
      script.addEventListener("error", onError);
    }

    return () => {
      cancelled = true;
      script?.removeEventListener("load", render);
      script?.removeEventListener("error", onError);
      // A script that failed is removed, so opening the form again retries it.
      if (failed.current && !window.turnstile) script?.remove();
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = undefined;
      token.current = null;
      failed.current = false;
      waiting.current?.(null);
    };
  }, [containerRef]);

  return useCallback(async (): Promise<string | null> => {
    const value =
      token.current ??
      (failed.current
        ? null
        : await new Promise<string | null>((resolve) => {
            const giveUp = () => {
              if (interactive.current) timer = setTimeout(giveUp, PATIENCE_MS);
              else waiting.current?.(null);
            };
            let timer = setTimeout(giveUp, PATIENCE_MS);
            waiting.current = (result) => {
              clearTimeout(timer);
              waiting.current = null;
              resolve(result);
            };
          }));

    token.current = null;
    if (widgetId.current) {
      failed.current = false;
      window.turnstile?.reset(widgetId.current);
    }
    return value;
  }, []);
}
