import Link from "next/link";
import InitialsTile from "@/app/components/ui/InitialsTile";
import type { Club } from "@/app/types";

/** Clubs you already follow, so there is no Follow button: a sideways row on a phone, a grid on desktop. */
export default function ProfileClubs({ clubs }: { clubs: Club[] }) {
  return (
    <ul className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] lg:gap-3 lg:px-0">
      {clubs.map((club) => (
        <li key={club.clubId} className="flex-none">
          <Link
            href={`/clubs/${club.clubId}`}
            className="flex h-full w-32 flex-col gap-3 rounded-row bg-night-800 p-3.5 hover:bg-night-700 lg:w-full lg:flex-row lg:items-center lg:gap-3.5"
          >
            <InitialsTile name={club.name} image={club.logo} className="h-14 w-14 text-lg" />
            <span className="line-clamp-3 min-w-0 text-[17px] leading-tight font-bold break-words">
              {club.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
