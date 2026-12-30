import { fireEvent, render } from "@testing-library/react";
import LogoIntro from "@/app/components/layout/LogoIntro";
import { LOGO_INTRO_KEY, START_LOGO_INTRO } from "@/app/lib/logo-intro";

const root = document.documentElement;
const plays = () => "logoIntro" in root.dataset;

/** What the browser does with the script in <head> on every page load. */
function openPage() {
  delete root.dataset.logoIntro;
  window.eval(START_LOGO_INTRO);
}

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  localStorage.clear();
  delete root.dataset.logoIntro;
});

describe("when the logo animation plays", () => {
  it("plays on the first page of the day, and not on a refresh", () => {
    openPage();
    expect(plays()).toBe(true);
    openPage();
    expect(plays()).toBe(false);
  });

  it("plays again the next day", () => {
    jest.useFakeTimers({ now: new Date(2027, 0, 14, 23, 50) });
    openPage();
    jest.setSystemTime(new Date(2027, 0, 14, 23, 59));
    openPage();
    expect(plays()).toBe(false);
    jest.setSystemTime(new Date(2027, 0, 15, 0, 1));
    openPage();
    expect(plays()).toBe(true);
  });

  it("never plays when the browser cannot remember it", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    openPage();
    expect(plays()).toBe(false);
    expect(localStorage.getItem(LOGO_INTRO_KEY)).toBeNull();
  });
});

describe("LogoIntro", () => {
  const animate = jest.fn();
  /** Tells the component that the drawing finished downloading at this time. */
  let drawingArrives: ((responseEnd: number) => void) | undefined;
  let reducedMotion: boolean;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2027, 0, 14, 12) });
    reducedMotion = false;
    drawingArrives = undefined;
    animate.mockReset().mockImplementation(() => ({ cancel: jest.fn(), onfinish: null }));
    Element.prototype.animate = animate;
    window.matchMedia = jest.fn().mockImplementation(() => ({ matches: reducedMotion }));
    performance.getEntriesByName = jest.fn().mockReturnValue([{ startTime: performance.now() }]);
    window.PerformanceObserver = class {
      constructor(callback: PerformanceObserverCallback) {
        drawingArrives = (responseEnd) =>
          callback(
            {
              getEntries: () => [{ name: "http://localhost/logo-intro.svg", responseEnd }],
            } as unknown as PerformanceObserverEntryList,
            this as unknown as PerformanceObserver,
          );
      }
      observe() {}
      disconnect() {}
    } as unknown as typeof PerformanceObserver;
    openPage();
  });

  function show({ headerLogo = true } = {}) {
    render(
      <>
        <LogoIntro />
        {headerLogo && <span data-site-logo />}
      </>,
    );
    const target = document.querySelector("[data-site-logo]");
    if (target) {
      target.getBoundingClientRect = () => ({ left: 48, top: 18, bottom: 70, width: 215 }) as DOMRect;
    }
    const logo = document.querySelector(".logo-intro-mark")!;
    logo.getBoundingClientRect = () => ({ left: 410, top: 335, bottom: 485, width: 620 }) as DOMRect;
    return logo;
  }

  /** Lets every running animation reach its end. */
  function endAnimations() {
    animate.mock.results.forEach(({ value }) => value.onfinish?.());
  }

  it("holds the finished logo, then moves it onto the one in the header", () => {
    const logo = show();
    drawingArrives!(performance.now());
    jest.advanceTimersByTime(1090);
    expect(animate).not.toHaveBeenCalled();

    jest.advanceTimersByTime(20);
    expect(animate.mock.contexts[0]).toBe(logo);
    const [frames, options] = animate.mock.calls[0];
    expect(frames[1].transform).toBe(`translate(-362px, -317px) scale(${215 / 620})`);
    expect(options.duration).toBe(800);

    expect(plays()).toBe(true);
    endAnimations();
    expect(plays()).toBe(false);
  });

  it("counts the writing from the first paint when the drawing was there before it", () => {
    show();
    const painted = performance.now() + 400;
    performance.getEntriesByName = jest.fn().mockReturnValue([{ startTime: painted }]);
    drawingArrives!(performance.now());
    jest.advanceTimersByTime(1490);
    expect(animate).not.toHaveBeenCalled();
    jest.advanceTimersByTime(20);
    expect(animate).toHaveBeenCalled();
  });

  it("fades where it is when the page has no header logo", () => {
    show({ headerLogo: false });
    drawingArrives!(performance.now());
    jest.advanceTimersByTime(1100);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0][0]).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    endAnimations();
    expect(plays()).toBe(false);
  });

  it.each(["pointerDown", "keyDown", "wheel", "touchMove"] as const)("is skipped by %s", (event) => {
    show();
    fireEvent[event](window);
    expect(plays()).toBe(false);
    jest.advanceTimersByTime(5000);
    expect(animate).not.toHaveBeenCalled();
  });

  it("goes on without the drawing when it does not arrive", () => {
    show();
    jest.advanceTimersByTime(3000);
    endAnimations();
    expect(plays()).toBe(false);
  });

  it("moves nothing for people who ask for reduced motion", () => {
    reducedMotion = true;
    show();
    jest.advanceTimersByTime(600);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0][0]).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(drawingArrives).toBeUndefined();
  });

  it("does nothing on every other page load", () => {
    openPage();
    show();
    jest.advanceTimersByTime(5000);
    expect(animate).not.toHaveBeenCalled();
  });
});
