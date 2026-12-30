import ClubCover from "@/app/components/club-page/ClubCover";
import Chip from "@/app/components/ui/Chip";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { titleSize } from "@/app/lib/event-text";

const SHOWN_INTERESTS = 3;

/** The top of the club's page as it is being filled in. A picture, so hidden from screen readers. */
export default function ClubPreview({
  name,
  logo,
  cover,
  interests,
}: {
  name: string;
  logo: string | null;
  cover?: string;
  interests: string[];
}) {
  const shownName = name.trim() || "Your club";
  return (
    <div
      aria-hidden="true"
      className="relative isolate flex min-h-[250px] flex-col items-start justify-end gap-2.5 overflow-hidden rounded-card bg-night-800 p-5 lg:min-h-[420px]"
    >
      <ClubCover photo={cover} sizes="(max-width: 1023px) 100vw, 440px" />
      <InitialsTile
        name={shownName}
        image={logo ?? undefined}
        className="h-16 w-16 text-xl lg:h-[88px] lg:w-[88px] lg:text-[30px]"
      />
      <p
        lang="en"
        className={`font-display w-full leading-[1.1] font-black break-words hyphens-auto ${titleSize(
          shownName,
          "text-[26px] lg:text-4xl",
          "text-xl lg:text-[28px]",
          "text-lg lg:text-2xl",
        )}`}
      >
        {shownName}
      </p>
      {interests.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {interests.slice(0, SHOWN_INTERESTS).map((label) => (
            <Chip key={label}>{label}</Chip>
          ))}
        </div>
      )}
    </div>
  );
}
