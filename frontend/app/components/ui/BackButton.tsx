"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

/** Back to where the person was, or to `fallback` when they arrived from a shared link. */
export default function BackButton({
  className = "",
  fallback = "/",
}: {
  className?: string;
  fallback?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      aria-label="Back"
      className={`flex cursor-pointer items-center justify-center rounded-xl hover:bg-night-600 ${className}`}
    >
      <ArrowLeft className="h-[22px] w-[22px]" aria-hidden="true" />
    </button>
  );
}
