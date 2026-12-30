"use client";

import { useEffect, useRef } from "react";

const WRITING = "/logo-intro.svg";
/** 0.9s of writing, then the finished logo stays still for 0.2s. */
const WRITE_AND_HOLD_MS = 1100;
const LEAVE_MS = 800;
/** Reduced motion: the finished logo, still, then a short fade. */
const STILL_MS = 600;
const FADE_MS = 200;
/** If the drawing has not arrived this long after the page was opened, go on without it. */
const GIVE_UP_MS = 3000;

const SKIP_EVENTS = ["pointerdown", "keydown", "wheel", "touchmove"] as const;

/**
 * The logo writes itself over the first page of the day, then moves to its place
 * in the header while the page appears.
 *
 * START_LOGO_INTRO decides whether it plays and globals.css shows it, so the
 * writing starts without waiting for React. This component only ends it, which is
 * why the logo holds still until the page can be used. If React never arrives,
 * globals.css takes it away.
 */
export default function LogoIntro() {
  const coverRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const cover = coverRef.current;
    const night = nightRef.current;
    const logo = logoRef.current;
    if (!("logoIntro" in root.dataset) || !cover || !night || !logo) return;

    const animations: Animation[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    let arrival: PerformanceObserver | undefined;

    function stop() {
      clearTimeout(timer);
      arrival?.disconnect();
      animations.forEach((animation) => animation.cancel());
      SKIP_EVENTS.forEach((name) => window.removeEventListener(name, finish));
    }

    function finish() {
      stop();
      delete root.dataset.logoIntro;
    }

    function animate(element: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      const animation = element.animate(frames, { fill: "both", ...options });
      animations.push(animation);
      return animation;
    }

    function fade() {
      animate(cover!, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS }).onfinish = finish;
    }

    function leave() {
      // The time limit in globals.css must not cut in from here on.
      cover!.style.animation = "none";
      const from = logo!.getBoundingClientRect();
      const to = document.querySelector("[data-site-logo]")?.getBoundingClientRect();
      // Some pages have no header on a phone, and a link can open further down the page.
      if (!to?.width || to.bottom <= 0) return fade();

      animate(
        logo!,
        [
          { transform: "none" },
          {
            transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`,
          },
        ],
        { duration: LEAVE_MS, easing: "cubic-bezier(0.2, 0, 0, 1)" },
      ).onfinish = finish;
      // The page waits for the logo to be out of its middle.
      animate(night!, [{ opacity: 1 }, { opacity: 0 }], {
        delay: LEAVE_MS * 0.3,
        duration: LEAVE_MS * 0.64,
        easing: "ease-out",
      });
    }

    const leaveAt = (time: number, how: () => void) => {
      clearTimeout(timer);
      timer = setTimeout(how, Math.max(0, time - performance.now()));
    };

    SKIP_EVENTS.forEach((name) => window.addEventListener(name, finish, { passive: true }));

    if (getComputedStyle(cover).visibility === "hidden") {
      // React came after the time limit, and the page is already showing.
      finish();
    } else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      leaveAt(performance.now() + STILL_MS, fade);
    } else {
      leaveAt(GIVE_UP_MS, fade);
      // The writing begins when the file has arrived and something is on screen,
      // usually before React. Asking the browser when that was, rather than loading
      // the file here too, matters: a second load starts the writing again.
      arrival = new PerformanceObserver((list) => {
        const file = (list.getEntries() as PerformanceResourceTiming[]).find(({ name }) =>
          name.endsWith(WRITING),
        );
        if (!file) return;
        arrival?.disconnect();
        const [painted] = performance.getEntriesByName("first-contentful-paint");
        const began = Math.max(file.responseEnd, painted?.startTime ?? performance.now());
        leaveAt(began + WRITE_AND_HOLD_MS, leave);
      });
      arrival.observe({ type: "resource", buffered: true });
    }

    return stop;
  }, []);

  return (
    <div ref={coverRef} aria-hidden="true" className="logo-intro">
      <div ref={nightRef} className="absolute inset-0 bg-night-900" />
      <div ref={logoRef} className="logo-intro-mark" />
    </div>
  );
}
