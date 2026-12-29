import Link from "next/link";
import SectionTitle from "@/app/components/night/SectionTitle";

/** What kind of event this is, and what it is about. Each one searches for more. */
export default function EventTags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      <SectionTitle>Tags</SectionTitle>
      <ul className="flex flex-wrap gap-2 lg:gap-2.5">
        {tags.map((tag) => (
          <li key={tag}>
            <Link
              href={`/events?q=${encodeURIComponent(tag)}`}
              className="flex h-11 items-center rounded-[10px] bg-night-700 px-4 text-base font-semibold hover:bg-night-600 lg:px-5"
            >
              {tag}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
