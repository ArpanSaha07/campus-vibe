"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import Toast from "@/app/components/ui/Toast";

/** The phone's own share sheet, or a copied link where there is none. */
export default function ShareClubButton({
  clubId,
  name,
  className = "",
}: {
  clubId: string;
  name: string;
  className?: string;
}) {
  const [copied, setCopied] = useState<boolean | null>(null);

  async function share() {
    const url = `${window.location.origin}/clubs/${clubId}`;
    if (navigator.share) {
      try {
        return await navigator.share({ title: name, url });
      } catch (error) {
        // Closing the share sheet rejects too, and is not a failure.
        if ((error as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        aria-label={`Share ${name}`}
        className={`flex cursor-pointer items-center justify-center bg-night-900 text-white hover:bg-night-600 ${className}`}
      >
        <Send className="h-5 w-5" aria-hidden="true" />
      </button>
      <Toast
        tone={copied ? "success" : "error"}
        message={
          copied === null
            ? null
            : copied
              ? "Link copied."
              : "We could not copy the link. Copy it from the address bar instead."
        }
        onDismiss={() => setCopied(null)}
      />
    </>
  );
}
