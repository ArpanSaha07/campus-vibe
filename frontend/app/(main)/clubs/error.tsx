"use client";

import { useEffect } from "react";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import NightPage from "@/app/components/night/NightPage";

/**
 * Failure boundary for the clubs listing.
 *
 * The page used to catch its own fetch error into a flag; now that it is a
 * Server Component it simply throws and this renders instead, with a real retry
 * button rather than the old advice to refresh.
 *
 * The [clubId] segment has its own error.tsx and not-found.tsx, so a broken or
 * missing club page reports itself rather than bubbling up here.
 */
export default function ClubsError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <NightPage className="px-4 py-10 lg:px-12 lg:py-20">
      <NightMessage
        headingLevel="h1"
        title="Clubs didn't load"
        body="Something went wrong on our side. Try again in a moment."
        action={<NightButton onClick={retry}>Try again</NightButton>}
      />
    </NightPage>
  );
}
