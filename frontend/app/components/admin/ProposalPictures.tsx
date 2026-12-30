"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { proposalPicture } from "@/app/lib/club-creation-requests";
import type { ClubCreationRequest } from "@/app/types";

/** The logo and photos of a club waiting for review. Each opens at full size. */
export default function ProposalPictures({ request }: { request: ClubCreationRequest }) {
  const { id, name, hasLogo, imageCount } = request;
  const [pictures, setPictures] = useState<{ alt: string; src: string }[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const load = async (picture: "logo" | `images/${number}`, alt: string) => {
      const src = await proposalPicture(id, picture);
      if (cancelled) URL.revokeObjectURL(src);
      else urls.push(src);
      return { alt, src };
    };
    Promise.all([
      ...(hasLogo ? [load("logo", `${name} logo`)] : []),
      ...Array.from({ length: imageCount }, (_, i) =>
        load(`images/${i}`, `${name} photo ${i + 1}`),
      ),
    ])
      .then((loaded) => !cancelled && setPictures(loaded))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [id, name, hasLogo, imageCount]);

  if (failed) return <p className="mt-3 text-sm text-neon-red">The pictures did not load.</p>;
  if (pictures.length === 0) return null;

  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {pictures.map(({ alt, src }) => (
        <li key={src}>
          <a
            href={src}
            target="_blank"
            rel="noopener"
            className="relative block h-20 w-28 overflow-hidden rounded-control bg-night-700"
          >
            <Image src={src} alt={alt} fill unoptimized className="object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}
