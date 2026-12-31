import { ArrowRight, CalendarDays, Check, ImagePlus, Instagram, Pencil, UserPlus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Button from "@/app/components/ui/Button";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { hueAt, LIT } from "@/app/lib/hues";

export interface SetupProgress {
  logo: boolean;
  description: boolean;
  event: boolean;
  instagram: boolean;
  team: boolean;
}

interface Step {
  key: keyof SetupProgress;
  title: string;
  why: string;
  action: string;
  href: string;
  Icon: LucideIcon;
}

const stepsFor = (clubId: string): Step[] => [
  {
    key: "logo",
    title: "Add your logo",
    why: "People spot it before they read the name.",
    action: "Add",
    href: `/manage/${clubId}/club`,
    Icon: ImagePlus,
  },
  {
    key: "description",
    title: "Write a description",
    why: "Say what you do and who should come.",
    action: "Write",
    href: `/manage/${clubId}/club`,
    Icon: Pencil,
  },
  {
    key: "event",
    title: "Put up your first event",
    why: "It shows up on campus right away.",
    action: "Create",
    href: `/create-event?club=${clubId}`,
    Icon: CalendarDays,
  },
  {
    key: "instagram",
    title: "Connect Instagram",
    why: "Events you post there show up here too.",
    action: "Connect",
    href: `/manage/${clubId}/instagram`,
    Icon: Instagram,
  },
  {
    key: "team",
    title: "Invite someone to help",
    why: "Clubs outlive the person who started them.",
    action: "Invite",
    href: `/manage/${clubId}/admins`,
    Icon: UserPlus,
  },
];

/** A new club's first five steps. A floor tile lights up for each one done. */
export default function ClubSetup({ clubId, progress }: { clubId: string; progress: SetupProgress }) {
  const steps = stepsFor(clubId);
  const done = steps.filter(({ key }) => progress[key]).length;

  return (
    <section className="rounded-card bg-night-800 p-[18px] lg:p-8">
      <div className="flex items-center justify-between gap-4">
        <SectionTitle size="md">Get the page ready</SectionTitle>
        <p className="flex-none font-semibold text-neon-yellow">
          {done} of {steps.length} done
        </p>
      </div>
      <div aria-hidden="true" className="mt-4 grid grid-cols-5 gap-1.5 lg:mt-5 lg:gap-2">
        {steps.map(({ key }, index) => (
          <span
            key={key}
            className={`h-11 rounded-control lg:h-[88px] ${index < done ? LIT[hueAt(index)] : "bg-night-700"}`}
          />
        ))}
      </div>
      <ul className="mt-3 divide-y divide-night-500 lg:mt-4">
        {steps.map(({ key, title, why, action, href, Icon }, index) => (
          <li key={key} className="flex items-center gap-3.5 py-3.5 lg:gap-[18px] lg:py-4">
            <span
              className={`flex h-10 w-10 flex-none items-center justify-center rounded-control lg:h-11 lg:w-11 ${
                progress[key] ? `text-night-900 ${LIT[hueAt(index)]}` : "bg-night-700 text-haze-200"
              }`}
            >
              {progress[key] ? (
                <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
              ) : (
                <Icon className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold lg:text-[17px]">{title}</h3>
              {!progress[key] && <p className="text-[15px] text-haze-200 lg:text-base">{why}</p>}
            </div>
            {progress[key] ? (
              <span className="text-haze-200">Done</span>
            ) : (
              <Button
                href={href}
                // The first event is what the page is for, so it is the pink one.
                tone={key === "event" ? "pink" : "ghost"}
                aria-label={title}
                className="max-lg:w-12 max-lg:px-0! lg:min-w-[110px]"
              >
                <ArrowRight className="h-5 w-5 lg:hidden" aria-hidden="true" />
                <span className="max-lg:hidden">{action}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
