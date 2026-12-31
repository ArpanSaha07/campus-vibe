"use client";

import { Copy, Map, MapPin } from "lucide-react";
import { useState } from "react";
import Button from "@/app/components/ui/Button";
import SectionTitle from "@/app/components/ui/SectionTitle";
import type { EventInstance } from "@/app/types";

/**
 * The address, directions, and two ways to use the address. Not for a bare place
 * name, which the tile above already says (Arpan).
 */
export default function EventLocation({ location }: { location: EventInstance["location"] }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const { name, address, locationDetails } = location;
  const query = encodeURIComponent(`${name}, ${address}`);

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  if (!address && !locationDetails) return null;

  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      <SectionTitle>Location</SectionTitle>
      <div className="flex flex-col gap-3 rounded-card bg-night-800 p-4 lg:p-7">
        <div className="flex items-center gap-4">
          <span className="lit-lavender flex h-11 w-11 flex-none items-center justify-center rounded-control text-night-900 lg:h-[52px] lg:w-[52px]">
            <MapPin className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg leading-snug font-bold lg:text-xl">{name}</p>
            {address && <p className="text-[17px]">{address}</p>}
          </div>
        </div>
        {locationDetails && <p className="text-[17px] text-haze-200 lg:ml-[68px]">{locationDetails}</p>}
        {address && (
          <div className="flex flex-wrap gap-2.5 lg:ml-[68px]">
            <Button
              tone="outline"
              href={`https://www.google.com/maps/search/?api=1&query=${query}`}
              external
            >
              <Map className="h-5 w-5" aria-hidden="true" />
              Open in Google Maps
            </Button>
            <Button tone="ghost" onClick={copy}>
              <Copy className="h-5 w-5" aria-hidden="true" />
              {copied === "yes" ? "Copied" : "Copy address"}
            </Button>
          </div>
        )}
        <p role="status" className="text-sm text-haze-200 empty:hidden">
          {copied === "failed" && "We could not copy it. Select the address above instead."}
        </p>
      </div>
    </section>
  );
}
