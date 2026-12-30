import FollowButton from "@/app/components/club/FollowButton";
import ClubCover from "@/app/components/club-page/ClubCover";
import ShareClubButton from "@/app/components/club-page/ShareClubButton";
import BackButton from "@/app/components/ui/BackButton";
import Chip from "@/app/components/ui/Chip";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { titleSize } from "@/app/lib/event-text";
import type { Club } from "@/app/types";

/** The club's first photo with its name over it. Without one, a lit dance floor. */
export default function ClubHero({ club, interests }: { club: Club; interests: string[] }) {
  return (
    <section className="relative isolate flex min-h-[340px] flex-col justify-end overflow-hidden bg-night-800 lg:min-h-[440px] lg:rounded-3xl">
      <ClubCover photo={club.images[0]} sizes="(max-width: 1440px) 100vw, 1344px" preload />

      <BackButton
        fallback="/clubs"
        className="absolute top-3.5 left-3 h-11 w-11 bg-night-900 lg:hidden"
      />
      <ShareClubButton
        clubId={club.clubId}
        name={club.name}
        className="absolute top-3.5 right-3 h-11 w-11 rounded-xl lg:top-5 lg:right-5 lg:h-12 lg:w-12"
      />

      <div className="flex items-end gap-3.5 px-4 pt-24 pb-3 lg:gap-7 lg:p-10 lg:pt-28 lg:pb-9">
        <InitialsTile
          name={club.name}
          image={club.logo}
          className="h-[76px] w-[76px] rounded-card! text-2xl lg:h-[124px] lg:w-[124px] lg:text-[40px]"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <h1
            lang="en"
            className={`font-display leading-[1.05] font-black tracking-[-0.01em] break-words hyphens-auto ${titleSize(
              club.name,
              "text-[32px] lg:text-[68px]",
              "text-2xl lg:text-5xl",
              "text-xl lg:text-4xl",
            )}`}
          >
            {club.name}
          </h1>
          {interests.length > 0 && (
            <div className="hidden flex-wrap gap-2 lg:flex">
              {interests.map((label) => (
                <Chip key={label}>{label}</Chip>
              ))}
            </div>
          )}
        </div>
        <FollowButton
          clubId={club.clubId}
          name={club.name}
          main
          className="hidden h-14! min-w-[168px] rounded-xl! text-lg! lg:block"
        />
      </div>
    </section>
  );
}
