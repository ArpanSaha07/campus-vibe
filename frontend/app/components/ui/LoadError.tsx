"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { hidesPhoneHeader } from "@/app/components/layout/routes";
import BackButton from "@/app/components/ui/BackButton";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";

/** What Next hands an error boundary. `error` is whatever was thrown. */
export interface LoadErrorProps {
  error: unknown;
  retry: () => void;
}

/**
 * What a page shows when it could not load: the backend down, a 500, a dropped
 * connection. Never for something that does not exist. That is not-found, and
 * the difference is what keeps an outage from telling someone their club or
 * event is gone.
 *
 * Every error.tsx is this, so the words and the button are the same everywhere.
 */
export default function LoadError({ error, retry }: LoadErrorProps) {
  const pathname = usePathname();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Page className="flex flex-col items-center gap-5 px-4 pt-4 pb-10 text-center lg:gap-[26px] lg:px-12 lg:pt-6 lg:pb-24">
      {/* A page that brings its own top bar on a phone has none while it is broken. */}
      {hidesPhoneHeader(pathname) && (
        <BackButton className="h-11 w-11 self-start bg-night-600 lg:hidden" />
      )}
      <div aria-hidden="true" className="mt-6 grid grid-cols-5 gap-1.5 lg:mt-0 lg:gap-2.5">
        {Array.from({ length: 15 }, (_, tile) => (
          <span
            key={tile}
            className={`h-[52px] w-[52px] rounded-lg lg:h-[104px] lg:w-[104px] lg:rounded-2xl ${
              tile === 7 ? "lit-pink" : tile % 2 ? "bg-night-800/50" : "bg-night-700"
            }`}
          />
        ))}
      </div>
      <h1 className="font-display text-[30px] leading-[1.05] font-black text-balance lg:text-[56px]">
        The lights went out
      </h1>
      <p className="max-w-[560px] text-[17px] leading-[1.45] text-haze-200 lg:text-[21px]">
        This page didn&apos;t load. It&apos;s on our side, so give it another go.
      </p>
      <Button size="lg" onClick={() => retry()} className="w-full lg:w-auto">
        Try again
      </Button>
    </Page>
  );
}
