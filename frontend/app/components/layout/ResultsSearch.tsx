"use client";

import { usePathname, useSearchParams } from "next/navigation";
import SearchBox from "@/app/components/layout/SearchBox";
import BackButton from "@/app/components/ui/BackButton";

/** What the results page is showing, or empty on every other page. */
function useShownSearch(): string {
  const pathname = usePathname();
  const query = useSearchParams().get("q")?.trim() ?? "";
  return pathname === "/events" ? query : "";
}

/** The header's search box, holding the words of the results page it is on. */
export function UrlSearchBox({ className }: { className?: string }) {
  const query = useShownSearch();
  return <SearchBox key={query} initialQuery={query} className={className} />;
}

/**
 * On a phone's results page the search box is the top bar, in place of the
 * logo and icons: the header hides those when this marker is in it.
 */
export function PhoneResultsBar() {
  const query = useShownSearch();
  if (!query) return null;
  return (
    <div data-results-search className="flex items-center gap-1 py-2.5 pr-4 pl-1.5 lg:hidden">
      <BackButton fallback="/events" className="h-11 w-11 flex-none" />
      <SearchBox key={query} initialQuery={query} className="min-w-0 flex-1" />
    </div>
  );
}
