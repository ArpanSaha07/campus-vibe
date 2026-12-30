"use client";

import { ArrowLeft, X } from "lucide-react";
import { useRouter } from "next/navigation";

/** Back to where the person was, or to `fallback` when they arrived from a shared link. */
export default function BackButton({
  className = "",
  fallback = "/",
  close = false,
}: {
  className?: string;
  fallback?: string;
  /** A cross, for a page that is one task to finish or leave. */
  close?: boolean;
}) {
  const router = useRouter();
  const Icon = close ? X : ArrowLeft;
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      aria-label={close ? "Close" : "Back"}
      className={`flex cursor-pointer items-center justify-center rounded-xl hover:bg-night-600 ${className}`}
    >
      <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  );
}
