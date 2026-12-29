import { act, render } from "@testing-library/react";
import DiscoBall from "@/app/components/ui/DiscoBall";
import { drawDiscoBall } from "@/app/lib/disco-ball";

jest.mock("@/app/lib/disco-ball", () => ({ drawDiscoBall: jest.fn() }));

const draw = jest.mocked(drawDiscoBall);
const motion = { matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() };
let show: (visible: boolean) => void;
let frames: Map<number, FrameRequestCallback>;
let now: number;

function tick(ms: number) {
  now += ms;
  const due = [...frames.values()];
  frames.clear();
  due.forEach((callback) => callback(now));
}

beforeEach(() => {
  jest.clearAllMocks();
  motion.matches = false;
  frames = new Map();
  now = 1000;
  let id = 0;
  jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    frames.set(++id, callback);
    return id;
  });
  jest.spyOn(window, "cancelAnimationFrame").mockImplementation((key) => void frames.delete(key));
  jest
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue({} as unknown as ReturnType<HTMLCanvasElement["getContext"]>);
  window.matchMedia = jest.fn().mockReturnValue(motion);
  window.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      show = (isIntersecting) =>
        act(() =>
          callback([{ isIntersecting } as IntersectionObserverEntry], this as never),
        );
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => jest.restoreAllMocks());

const timeOfLastFrame = () => draw.mock.lastCall![2];

describe("DiscoBall", () => {
  it("stands still unless asked to spin", () => {
    const { container } = render(<DiscoBall />);
    expect(container.querySelector("img")).toBeInTheDocument();
    expect(container.querySelector("canvas")).not.toBeInTheDocument();
  });

  it("draws only on screen, and carries on from where it stopped", () => {
    render(<DiscoBall spinning />);
    expect(frames.size).toBe(0);

    show(true);
    tick(0);
    tick(40);
    expect(timeOfLastFrame()).toBeCloseTo(0.04);

    show(false);
    expect(frames.size).toBe(0);

    show(true);
    tick(60_000);
    expect(timeOfLastFrame()).toBeCloseTo(0.04);
  });

  it("keeps the still ball under reduced motion", () => {
    motion.matches = true;
    const { container } = render(<DiscoBall spinning />);
    show(true);
    expect(frames.size).toBe(0);
    expect(container.querySelector("canvas")).not.toBeVisible();
    expect(container.querySelector("img")).toBeInTheDocument();
  });

  it("stops when it is removed", () => {
    const { unmount } = render(<DiscoBall spinning />);
    show(true);
    unmount();
    expect(frames.size).toBe(0);
  });
});
