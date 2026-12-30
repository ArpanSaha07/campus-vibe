import SiteShell from "@/app/components/layout/SiteShell";
import Button from "@/app/components/ui/Button";
import DiscoBall from "@/app/components/ui/DiscoBall";
import Page from "@/app/components/ui/Page";

// Three across has to fit a 320px phone.
const tile = "h-[min(100px,27vw)] w-[min(100px,27vw)] flex-none lg:h-[260px] lg:w-[260px]";
const four = `${tile} flex items-center justify-center rounded-2xl font-display text-6xl font-black text-night-900 lg:rounded-[28px] lg:text-[160px]`;

/** For an address that matches no page at all, so it brings its own header and footer. */
export default function PageNotFound() {
  return (
    <SiteShell>
      <Page className="flex flex-col items-center gap-5 px-5 pt-14 pb-7 text-center lg:gap-[26px] lg:px-12 lg:pt-6 lg:pb-24">
        <div role="img" aria-label="404" className="flex items-center gap-2 lg:gap-4">
          <span className={`${four} lit-yellow`}>4</span>
          <DiscoBall spinning className={tile} />
          <span className={`${four} lit-pink`}>4</span>
        </div>
        <h1 className="font-display text-[30px] leading-[1.05] font-black text-balance lg:text-[56px]">
          There is no page here
        </h1>
        <p className="text-[17px] text-haze-200 lg:text-[21px]">
          The link may be old, or have a typo in it.
        </p>
        <Button href="/events" size="lg" className="w-full lg:w-auto">
          See what&apos;s on
        </Button>
      </Page>
    </SiteShell>
  );
}
