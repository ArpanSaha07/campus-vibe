"use client";

import { useEffect, useState } from "react";
import { countFeaturedClubs, FEATURED_CLUBS } from "@/app/lib/services/clubService";

/**
 * Whether the homepage has no place left for a club. Never for one that has a
 * place already, and false until the answer is in or when it does not come: the
 * server refuses one too many itself.
 *
 * @param featured whether the club holds a place now, as last saved
 */
export function useFeaturedFull(featured: boolean): boolean {
  const [full, setFull] = useState(false);

  useEffect(() => {
    let cancelled = false;
    countFeaturedClubs()
      .then((count) => {
        if (!cancelled) setFull(count >= FEATURED_CLUBS);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [featured]);

  return full && !featured;
}
