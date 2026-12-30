"use client";

import Image from "next/image";
import { useState } from "react";
import { hueFor, initialsOf, LIT, type Hue } from "@/app/lib/hues";

/**
 * Only what next/image accepts; it throws during render on anything else
 * (BUG-040). `data:` is a picture just picked in a form.
 */
function isRenderableSrc(src: string): boolean {
  return /^(\/|https?:\/\/|data:image\/)/.test(src);
}

/**
 * A lit square standing for a club: its logo when it has one, otherwise its
 * initials. Decorative, because the name is always printed beside it. Size and
 * text size come from `className`.
 */
export default function InitialsTile({
  name,
  image,
  hue,
  className = "h-16 w-16 text-xl",
}: {
  name: string;
  image?: string | null;
  /** Defaults to a colour derived from the name. */
  hue?: Hue;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = image?.trim() ?? "";

  return (
    <span
      aria-hidden="true"
      className={`relative flex flex-none items-center justify-center overflow-hidden rounded-control font-display leading-none font-black text-night-900 ${LIT[hue ?? hueFor(name)]} ${className}`}
    >
      {src && isRenderableSrc(src) && !failed ? (
        <Image
          src={src}
          alt=""
          fill
          sizes="124px"
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}
