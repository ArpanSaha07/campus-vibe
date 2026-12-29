import Link from "next/link";
import FollowButton from "@/app/components/club/FollowButton";
import InitialsTile from "@/app/components/night/InitialsTile";

export default function OrganizerCard({
  clubId,
  name,
  logo,
}: {
  clubId: string;
  name: string;
  /** Missing when the club could not be loaded; its initials stand in. */
  logo?: string;
}) {
  return (
    <section
      aria-label="Organized by"
      className="flex items-center gap-4 rounded-[18px] bg-night-800 p-4 lg:p-6"
    >
      <InitialsTile name={name} image={logo} className="h-[52px] w-[52px] text-lg lg:h-16 lg:w-16 lg:text-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-base text-haze-200">Organized by</p>
        <Link
          href={`/clubs/${clubId}`}
          className="block text-lg leading-tight font-bold hover:underline lg:text-xl"
        >
          {name}
        </Link>
      </div>
      <FollowButton clubId={clubId} name={name} className="lg:min-w-[116px]" />
    </section>
  );
}
