import BackButton from "@/app/components/night/BackButton";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import NightPage from "@/app/components/night/NightPage";

/**
 * Shown when page.tsx calls notFound() for an id no event has — including an id
 * that is not a number at all, which cannot name an event and is answered
 * without a request.
 *
 * Scoped to this segment rather than falling back to the root 404 so it keeps
 * (main)'s navbar and footer and can offer somewhere to go next.
 */
export default function EventNotFound() {
  return (
    <NightPage className="px-4 pt-4 pb-10 lg:px-12 lg:py-20">
      <BackButton className="mb-4 h-11 w-11 bg-night-600 lg:hidden" />
      <NightMessage
        headingLevel="h1"
        title="Event not found"
        body="It may have been cancelled or removed."
        action={
          <NightButton href="/events">See all events</NightButton>
        }
      />
    </NightPage>
  );
}
