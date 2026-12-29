import SiteShell from "@/app/components/layout/SiteShell";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";

/** For an address that matches no page at all, so it brings its own header and footer. */
export default function PageNotFound() {
  return (
    <SiteShell>
      <Page width="site">
        <EmptyState
          headingLevel="h1"
          title="There is no page here"
          body="The link may be old, or have a typo in it."
          action={<Button href="/events">See what is on</Button>}
        />
      </Page>
    </SiteShell>
  );
}
