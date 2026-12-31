import type { Metadata } from "next";
import Image from "next/image";
import { Heart, Search, Sparkles, UsersRound, type LucideIcon } from "lucide-react";
import stagePhoto from "@/public/oap-image1.webp";
import BackButton from "@/app/components/ui/BackButton";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { LIT, type Hue } from "@/app/lib/hues";

// Static content, no data fetching, so this route prerenders at build time
// without needing a backend.

export const metadata: Metadata = {
  title: "About · CampusVibe",
  description: "CampusVibe brings McGill campus events and clubs together in one place.",
};

const FEATURES: { Icon: LucideIcon; hue: Hue; title: string; body: string }[] = [
  {
    Icon: Search,
    hue: "yellow",
    title: "Every event in one place",
    body: "Clubs post on Instagram, newsletters and group chats. We bring it together.",
  },
  {
    Icon: Heart,
    hue: "pink",
    title: "Save it and find it again",
    body: "Save events, tell clubs you are coming, and add them to your calendar.",
  },
  {
    Icon: UsersRound,
    hue: "cyan",
    title: "Follow the clubs you like",
    body: "You hear about it when they put something new up.",
  },
  {
    Icon: Sparkles,
    hue: "lavender",
    title: "Not sure what to do?",
    body: "Tell the planner what you feel like and it builds you a night.",
  },
];

export default function AboutPage() {
  return (
    <Page width="site" className="pt-0! lg:pt-2!">
      <section className="relative isolate -mx-4 flex min-h-[400px] flex-col justify-end overflow-hidden lg:mx-0 lg:min-h-[520px] lg:rounded-3xl">
        <Image
          src={stagePhoto}
          alt="Students at an outdoor stage on campus"
          fill
          preload
          sizes="(max-width: 1440px) 100vw, 1344px"
          className="-z-10 object-cover object-[50%_55%]"
        />
        <div aria-hidden="true" className="photo-fade absolute inset-x-0 bottom-0 -z-10 h-[88%]" />
        <BackButton className="absolute top-3.5 left-3 h-11 w-11 bg-night-900 lg:hidden" />
        <div className="px-4 pt-24 pb-5 lg:p-10">
          <h1 className="font-display text-[42px] leading-[1.05] font-black tracking-[-0.01em] lg:text-[92px]">
            Find your vibe
          </h1>
          <p className="mt-3 max-w-[760px] text-lg leading-[1.45] text-haze-100 lg:mt-[18px] lg:text-[22px]">
            CampusVibe shows McGill students what is happening on and around campus, and gives clubs
            one place to reach them.
          </p>
        </div>
      </section>

      <section className="mt-10 grid gap-3.5 lg:mt-16 lg:grid-cols-[1fr_1.5fr] lg:items-start lg:gap-12">
        <SectionTitle>Why it exists</SectionTitle>
        <div className="flex flex-col gap-3.5 text-lg leading-[1.55] text-haze-100 lg:gap-4 lg:text-[21px]">
          <p>
            We kept finding out about great events the day after they happened. They were on an
            Instagram page we didn&apos;t follow, or in a newsletter nobody opened.
          </p>
          <p>So we put them in one place. Less scrolling, more going out.</p>
        </div>
      </section>

      <section className="mt-10 lg:mt-16">
        <SectionTitle>What you can do</SectionTitle>
        <ul className="mt-4 grid gap-1.5 lg:mt-6 lg:grid-cols-4 lg:gap-2">
          {FEATURES.map(({ Icon, hue, title, body }) => (
            <li
              key={title}
              className={`${LIT[hue]} flex flex-col justify-between gap-5 rounded-card p-[18px] text-night-900 lg:min-h-[236px] lg:gap-7 lg:p-[26px]`}
            >
              <Icon className="h-7 w-7 lg:h-[34px] lg:w-[34px]" strokeWidth={2.2} aria-hidden="true" />
              <div>
                <h3 className="font-display text-[19px] leading-[1.15] font-black xl:text-[23px]">
                  {title}
                </h3>
                <p className="mt-2 text-base leading-[1.4] lg:text-[17px]">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 flex flex-col gap-5 rounded-card bg-night-800 p-5 lg:mt-16 lg:flex-row lg:items-center lg:gap-8 lg:rounded-3xl lg:px-11 lg:py-10">
        <div className="flex-1">
          <SectionTitle>Run a club?</SectionTitle>
          <p className="mt-2 text-[17px] text-haze-200 lg:text-xl">
            Start a page, post your events and let people find you.
          </p>
        </div>
        <Button href="/create-club" size="lg">
          Start a club page
        </Button>
      </section>
    </Page>
  );
}
