import type { Metadata } from "next";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";

export const metadata: Metadata = {
  title: "Account closed · CampusVibe",
  robots: { index: false },
};

/** Where closing an account ends. Its own page because the profile is gone by now. */
export default function AccountClosedPage() {
  return (
    <Page className="flex flex-col items-center gap-5 px-5 pt-14 pb-10 text-center lg:pt-24 lg:pb-32">
      <h1 className="font-display text-[30px] leading-[1.05] font-black text-balance lg:text-[56px]">
        Your account is closed
      </h1>
      <p className="max-w-[560px] text-[17px] text-haze-200 lg:text-[21px]">
        Everything tied to it has been deleted. You can still browse events and clubs.
      </p>
      <Button href="/events" size="lg" className="w-full lg:w-auto">
        See what&apos;s on
      </Button>
    </Page>
  );
}
