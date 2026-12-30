import BackButton from "@/app/components/ui/BackButton";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";

/**
 * Shown when `page.tsx` calls notFound() for a slug no club has.
 *
 * Deliberately the same card the page used to render inline, so nothing about
 * the screen changes — what changes is the response carrying it, which is now a
 * real 404 with Next's noindex tag rather than a 200 that looks fine to a
 * crawler. Scoped to this segment rather than using the root not-found page so
 * it keeps (main)'s navbar and footer and can offer a way onward.
 */
export default function ClubNotFound() {
  return (
    <Page width="site">
      <BackButton fallback="/clubs" className="mb-4 h-11 w-11 bg-night-600 lg:hidden" />
      <EmptyState
        headingLevel="h1"
        title="Club not found"
        body="This club page doesn't exist — it may have been renamed or removed."
        action={
          <Button href="/clubs">
            Browse all clubs
          </Button>
        }
      />
    </Page>
  );
}
