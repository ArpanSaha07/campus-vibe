"use client";

import { useEffect } from "react";
import BackButton from "@/app/components/night/BackButton";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import NightPage from "@/app/components/night/NightPage";

/**
 * Shown when loading an event fails for a reason that is not "it doesn't exist"
 * — the backend being down, a 500, a dropped connection.
 *
 * Kept separate from not-found.tsx so an outage never tells someone their event
 * was cancelled. `getEvent` returns null only for a 404 and rethrows everything
 * else, which is what keeps the two screens honest.
 */
export default function EventError({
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
    <NightPage className="px-4 pt-4 pb-10 lg:px-12 lg:py-20">
      <BackButton className="mb-4 h-11 w-11 bg-night-600 lg:hidden" />
      <NightMessage
        headingLevel="h1"
        title="This event did not load"
        body="Something went wrong on our side. The event is still there."
        action={<NightButton onClick={retry}>Try again</NightButton>}
      />
    </NightPage>
  );
}
