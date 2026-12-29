"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { drawDiscoBall } from "@/app/lib/disco-ball";

const SECONDS_PER_TURN = 15;
// The ball moves a few pixels a second, so more frames only cost battery.
const FRAME_MS = 1000 / 30;

/**
 * Every disco ball on the site. Decorative, and still unless asked to spin: then
 * a turning ball is drawn over the still one, only while it is on screen.
 * People who ask for reduced motion keep the still one.
 */
export default function DiscoBall({
  spinning = false,
  className = "",
}: {
  spinning?: boolean;
  /** Its size, and where it sits. */
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !("IntersectionObserver" in window) || !window.matchMedia) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    let frame = 0;
    let last = 0;
    let elapsed = 0;

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const passed = now - last;
      // Screens tick at 60 or 120 a second, so allow for a tick landing early.
      if (last && passed < FRAME_MS - 2) return;
      // After a pause the ball carries on from where it was.
      if (last) elapsed += Math.min(passed, 100) / 1000;
      last = now;
      drawDiscoBall(ctx!, canvas!.width, elapsed, SECONDS_PER_TURN);
    }

    function update() {
      cancelAnimationFrame(frame);
      last = 0;
      canvas!.hidden = reducedMotion.matches;
      if (!onScreen || reducedMotion.matches) return;
      const size = Math.round(canvas!.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
      if (canvas!.width !== size) canvas!.width = canvas!.height = size;
      frame = requestAnimationFrame(draw);
    }

    const observer = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      update();
    });
    observer.observe(canvas.parentElement!);
    reducedMotion.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener("change", update);
    };
  }, [spinning]);

  return (
    <span aria-hidden="true" className={`relative block ${className}`}>
      <Image src="/night/disco-ball.svg" alt="" fill unoptimized loading="eager" />
      {spinning && (
        <canvas ref={canvasRef} hidden className="absolute inset-0 h-full w-full" />
      )}
    </span>
  );
}
