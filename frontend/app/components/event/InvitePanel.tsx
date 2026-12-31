"use client";

import { eventPath } from "@/app/lib/event-path";

import { Check, Link2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { InstagramIcon, WhatsAppIcon } from "@/app/components/event/BrandIcons";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { eventWhen, placeOf } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

const tile =
  "flex h-[100px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl text-base font-bold text-night-900 lg:h-[92px]";

type Copied = null | "link" | "instagram" | "failed";

const NOTES: Record<Exclude<Copied, null>, string> = {
  link: "Link copied.",
  instagram: "Link copied. Paste it in an Instagram message or story.",
  failed: "We could not copy the link. Copy it from the address bar instead.",
};

/** What an invitation says, and three ways to send it. */
export default function InvitePanel({ event }: { event: EventInstance }) {
  const [copied, setCopied] = useState<Copied>(null);
  const url = `${window.location.origin}${eventPath(event)}`;
  const invitation = `Come to ${event.title} with me`;
  const where = `${eventWhen(event)}, ${placeOf(event).place}`;
  const text = `${invitation}! ${where}`;

  async function copy(done: "link" | "instagram") {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(done);
    } catch {
      setCopied("failed");
    }
  }

  // Instagram has no link that opens it with a message. A phone's own share
  // sheet lists it; a computer gets the link to paste.
  async function instagram() {
    if (!navigator.share) return copy("instagram");
    try {
      await navigator.share({ title: event.title, text, url });
    } catch (error) {
      // Closing the share sheet rejects too, and is not a failure.
      if ((error as Error).name !== "AbortError") await copy("instagram");
    }
  }

  return (
    <>
      <div className="flex items-center gap-3.5 rounded-xl bg-night-900 p-2.5">
        <Image
          src={event.images[0] || FALLBACK_EVENT_IMAGE}
          alt=""
          width={64}
          height={64}
          className="h-16 w-16 flex-none rounded-lg object-cover"
        />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[17px] leading-snug font-bold">{invitation}</p>
          <p className="text-sm text-haze-200">{where}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`lit-green ${tile}`}
        >
          <WhatsAppIcon />
          WhatsApp
        </a>
        <button type="button" onClick={instagram} className={`lit-pink ${tile}`}>
          <InstagramIcon />
          Instagram
        </button>
        <button type="button" onClick={() => copy("link")} className={`lit-lavender ${tile}`}>
          {copied === "link" ? (
            <Check className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Link2 className="h-7 w-7" aria-hidden="true" />
          )}
          {copied === "link" ? "Copied" : "Copy link"}
        </button>
      </div>
      <p role="status" className="text-sm text-haze-200 empty:hidden">
        {copied && NOTES[copied]}
      </p>
    </>
  );
}
