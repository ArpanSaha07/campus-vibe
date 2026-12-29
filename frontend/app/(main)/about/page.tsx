import type { Metadata } from "next";
import Button from "@/app/components/ui/Button";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import SectionTitle from "@/app/components/ui/SectionTitle";

// Static content, no data fetching, so this route prerenders at build time
// without needing a backend.

export const metadata: Metadata = {
  title: "About · CampusVibe",
  description: "CampusVibe brings McGill campus events and clubs together in one place.",
};

const FEATURES: { title: string; body: string }[] = [
  { title: "Discover campus events in one place", body: "instead of checking multiple platforms." },
  { title: "Search and filter events", body: "based on your interests and preferences." },
  { title: "Follow your favorite clubs", body: "and keep up with what they are organizing." },
  { title: "Bookmark events", body: "you want to attend and easily find them again." },
  { title: "Keep track of upcoming opportunities", body: "so important events do not slip by." },
  { title: "Discover new clubs and activities", body: "beyond the ones you already follow." },
  { title: "Get more relevant event recommendations", body: "based on your interests and activity." },
  { title: "Add events to your calendar", body: "to better organize your campus schedule." },
  { title: "For club organizers:", body: "create, update, and manage your events from one place." },
  { title: "Reach more students", body: "by making club events easier to discover across the McGill community." },
];

export default function AboutPage() {
  return (
    <Page width="site">
      <PageTitle>About CampusVibe</PageTitle>
      <p className="mt-5 max-w-3xl text-[17px] leading-relaxed text-haze-100 lg:text-lg">
        CampusVibe is a community platform built for McGill students and student organizations. It helps
        students discover and keep track of events happening on and around the McGill campus, while giving club
        organizers one place to manage their events and reach more students.
      </p>

      <section className="mt-12 flex max-w-3xl flex-col gap-4 lg:mt-20">
        <SectionTitle>Why CampusVibe exists</SectionTitle>
        <p className="text-xl leading-snug font-semibold text-neon-yellow">
          CampusVibe was created after repeatedly discovering interesting events only after they had already
          happened.
        </p>
        <p className="text-[17px] leading-relaxed text-haze-100">
          Keeping track of opportunities across Instagram pages, newsletters, Facebook, club websites, and other
          platforms made it easy to miss events from favorite clubs, including valuable networking, academic,
          social, and career opportunities.
        </p>
        <p className="text-[17px] leading-relaxed text-haze-100">
          CampusVibe brings those events together in one place so students can spend less time searching and
          more time participating.
        </p>
      </section>

      <section className="mt-12 lg:mt-20">
        <SectionTitle>What you can do with CampusVibe</SectionTitle>
        <ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="rounded-card bg-night-800 p-5 text-[17px] text-haze-200">
              <strong className="font-bold text-white">{feature.title}</strong> {feature.body}
            </li>
          ))}
        </ul>
      </section>

      <section className="lit-lavender mt-12 flex flex-col gap-6 rounded-card px-6 py-10 text-night-900 lg:mt-20 lg:flex-row lg:items-center lg:justify-between lg:px-12">
        <p className="max-w-2xl font-display text-xl leading-snug font-bold lg:text-2xl">
          CampusVibe is built specifically for the McGill community, with the goal of making campus life easier
          to explore, organize, and enjoy.
        </p>
        <div className="flex flex-none flex-wrap gap-3">
          <Button tone="midnight" href="/events">
            Discover events
          </Button>
          <Button tone="white" href="/clubs">
            Explore clubs
          </Button>
        </div>
      </section>
    </Page>
  );
}
