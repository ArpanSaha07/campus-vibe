import { Pencil } from "lucide-react";
import ProfileSocialLinks from "@/app/components/profile/ProfileSocialLinks";
import BackButton from "@/app/components/ui/BackButton";
import Button from "@/app/components/ui/Button";
import Chip from "@/app/components/ui/Chip";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";
import { titleSize } from "@/app/lib/event-text";
import { hueAt } from "@/app/lib/hues";
import { degreeLabel } from "@/app/lib/profile-options";
import { labelFor } from "@/app/lib/taxonomy";
import type { User, UserProfile } from "@/app/types";

const present = (value: string | null | undefined): value is string => Boolean(value?.trim());

/**
 * Who this is: initials, name, studies, interests, bio and links. Interests and
 * links obey the two switches in Edit profile, here as well as wherever other
 * people will see a profile, so the switch shows what it does.
 */
export default function ProfileHeader({
  user,
  profile,
}: {
  user: Pick<User, "name" | "email" | "createdAt">;
  /** Null while it loads. */
  profile: UserProfile | null;
}) {
  // Broadest to narrowest, so the row reads as an answer to what they study.
  const studies = profile
    ? [degreeLabel(profile.degree), profile.faculty, ...profile.subjects].filter(present)
    : [];
  const { interests: catalogue, failed } = useInterestCatalogue();
  // Held back until the names arrive, or `board-games` would flash by first.
  const interests =
    profile?.showInterests && (catalogue || failed)
      ? profile.interests.map((slug) => labelFor(catalogue ?? [], slug))
      : [];
  const bio = profile?.bio?.trim();
  // Pinned to en-US because the word beside it is hardcoded English (BUG-025).
  const joined = new Date(user.createdAt).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return (
    <header>
      <div className="-ml-2.5 flex h-16 items-center justify-between lg:hidden">
        <BackButton className="h-11 w-11" />
        <EditButton tone="ghost" size="sm" />
      </div>

      {/* One grid, two arrangements: on a phone the text runs under the tile
          and the name, on desktop it stays beside the tile. */}
      <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 lg:mt-0 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-9">
        <InitialsTile
          name={user.name}
          hue="yellow"
          className="h-[88px] w-[88px] rounded-2xl text-[28px] lg:row-span-2 lg:h-[188px] lg:w-[188px] lg:rounded-3xl lg:text-[56px]"
        />
        <h1
          className={`font-display leading-[1.05] font-black text-balance break-words ${titleSize(
            user.name,
            "text-[28px] lg:text-[60px]",
            "text-2xl lg:text-5xl",
            "text-xl lg:text-4xl",
          )}`}
        >
          {user.name}
        </h1>

        <div className="col-span-2 mt-4 flex flex-col gap-4 lg:col-span-1 lg:col-start-2 lg:mt-5">
          {studies.length > 0 && (
            <ul aria-label="Studies" className="flex flex-wrap gap-1.5 lg:gap-2">
              {studies.map((study) => (
                <li key={study}>
                  <Chip>{study}</Chip>
                </li>
              ))}
            </ul>
          )}
          {interests.length > 0 && (
            <ul aria-label="Interests" className="-mt-2 flex flex-wrap gap-1.5 lg:gap-2">
              {interests.map((label, index) => (
                <li key={label}>
                  <Chip hue={hueAt(index)}>{label}</Chip>
                </li>
              ))}
            </ul>
          )}
          {/* whitespace-pre-line keeps the line breaks someone typed. */}
          {bio && (
            <p className="max-w-[720px] text-[17px] leading-normal break-words whitespace-pre-line lg:text-xl">
              {bio}
            </p>
          )}
          {profile && !bio && studies.length === 0 && (
            <p className="max-w-[720px] text-[17px] text-haze-200 lg:text-xl">
              Nothing here yet. Add a bio and what you study.
            </p>
          )}
          {profile?.showSocialLinks && (
            <ProfileSocialLinks links={profile.socialLinks} name={user.name} />
          )}
        </div>

        <div className="col-span-2 mt-5 flex flex-col text-base text-haze-200 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:items-end lg:gap-3">
          <EditButton tone="white" size="md" className="max-lg:hidden" />
          <p className="break-all">{user.email}</p>
          <p>Joined {joined}</p>
        </div>
      </div>
    </header>
  );
}

function EditButton({
  tone,
  size,
  className,
}: {
  tone: "ghost" | "white";
  size: "sm" | "md";
  className?: string;
}) {
  return (
    <Button href="/profile/edit" tone={tone} size={size} className={className}>
      <Pencil className="h-5 w-5" aria-hidden="true" />
      Edit profile
    </Button>
  );
}
