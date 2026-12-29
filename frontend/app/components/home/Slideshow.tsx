"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

const SLIDE_MS = 5000;
/** Less movement than this is a click, not a swipe. */
const DRAG_START = 8;
/** How far to pull before letting go changes the slide. */
const SWIPE = 60;

/**
 * Slides that change by themselves, by swipe, by mouse drag or by a dot. They
 * wait while someone points at them, uses the keyboard in them or drags them,
 * and never start by themselves for people who ask for reduced motion.
 */
export default function Slideshow({
  label,
  slides,
  initial = 0,
  className = "",
}: {
  label: string;
  slides: { key: string; name: string; content: ReactNode }[];
  initial?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(initial);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  /** Pixels pulled so far, or null when nobody is dragging. */
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; id: number } | null>(null);
  const dragged = useRef(false);

  const count = slides.length;
  const waiting = hovered || focused || drag !== null;

  useEffect(() => {
    if (waiting || count < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, waiting, count]);

  function onPointerDown(event: PointerEvent) {
    dragged.current = false;
    if (count < 2 || !event.isPrimary || event.button !== 0) return;
    start.current = { x: event.clientX, id: event.pointerId };
  }

  function onPointerMove(event: PointerEvent) {
    if (!start.current || start.current.id !== event.pointerId) return;
    const moved = event.clientX - start.current.x;
    if (!dragged.current) {
      if (Math.abs(moved) < DRAG_START) return;
      dragged.current = true;
      // Only now: capturing on press would take the click away from links.
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    // There is nothing past the ends, so the slide gives only a little.
    const pastEnd = (index === 0 && moved > 0) || (index === count - 1 && moved < 0);
    setDrag(pastEnd ? moved / 4 : moved);
  }

  function endDrag(event: PointerEvent, cancelled = false) {
    if (!start.current || start.current.id !== event.pointerId) return;
    const moved = event.clientX - start.current.x;
    start.current = null;
    setDrag(null);
    if (cancelled || !dragged.current || Math.abs(moved) < SWIPE) return;
    setIndex(Math.min(Math.max(index + (moved < 0 ? 1 : -1), 0), count - 1));
  }

  /** The click that ends a drag must not open the event under it. */
  function onClickCapture(event: MouseEvent) {
    if (!dragged.current) return;
    dragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <section
      aria-label={label}
      aria-roledescription="carousel"
      className={`relative overflow-hidden ${className}`}
      onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
    >
      <div
        className={`flex h-full touch-pan-y select-none ${
          drag === null
            ? "transition-transform duration-500 ease-snap motion-reduce:transition-none"
            : "cursor-grabbing"
        }`}
        style={{ transform: `translateX(calc(${-index * 100}% + ${drag ?? 0}px))` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={(event) => endDrag(event, true)}
        onClickCapture={onClickCapture}
        // The browser's own dragging of links and pictures would end ours.
        onDragStart={(event) => event.preventDefault()}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.key}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            inert={i !== index}
            className="h-full w-full shrink-0"
          >
            {slide.content}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div
          role="group"
          aria-label="Choose a slide"
          className="absolute bottom-4 left-1/2 flex -translate-x-1/2 rounded-full bg-night-900/70 px-2"
        >
          {slides.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${slide.name}`}
              aria-current={i === index}
              className="group flex h-8 min-w-8 cursor-pointer items-center justify-center"
            >
              <span
                className={`h-2.5 rounded-full transition-[width] duration-200 motion-reduce:transition-none ${
                  i === index ? "w-7 bg-neon-yellow" : "w-2.5 bg-white/60 group-hover:bg-white"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
