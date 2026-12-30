import { Check, Mail, Search } from "lucide-react";
import Button from "@/app/components/ui/Button";
import DiscoBall from "@/app/components/ui/DiscoBall";
import Page from "@/app/components/ui/Page";
import { LIT } from "@/app/lib/hues";

export const metadata = { title: "Your club is with a reviewer" };

const STEPS = [
  { Icon: Check, text: "You sent it", tile: `${LIT.yellow} text-night-900` },
  { Icon: Search, text: "A person on our team reads it", tile: `${LIT.pink} text-night-900` },
  { Icon: Mail, text: "We email you when the page is live", tile: "bg-night-700 text-haze-200" },
];

export default async function ClubSentPage({
  searchParams,
}: {
  searchParams: Promise<{ pictures?: string }>;
}) {
  const picturesMissing = (await searchParams).pictures === "missing";

  return (
    <Page width="site" className="flex flex-col items-center gap-7 lg:gap-9">
      <DiscoBall spinning className="mt-5 h-36 w-36 lg:mt-3 lg:h-[212px] lg:w-[212px]" />
      <h1 className="font-display text-center text-[30px] leading-[1.05] font-black text-balance lg:text-[56px]">
        Your club is with a reviewer
      </h1>
      <ol className="flex flex-col gap-3">
        {STEPS.map(({ Icon, text, tile }) => (
          <li key={text} className="flex items-center gap-3.5 text-lg font-semibold lg:text-xl">
            <span
              className={`flex h-11 w-11 flex-none items-center justify-center rounded-control ${tile}`}
            >
              <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
            </span>
            {text}
          </li>
        ))}
      </ol>
      {picturesMissing && (
        <p className="max-w-[480px] text-center text-haze-200">
          Some of your pictures did not upload. You can add them yourself as soon as the page is
          live.
        </p>
      )}
      <Button href="/events" size="lg" className="w-full lg:w-auto">
        See what&apos;s on
      </Button>
    </Page>
  );
}
