import Link from "next/link";
import SectionTitle from "@/app/components/ui/SectionTitle";

const tagClasses =
  "flex h-11 items-center rounded-control bg-night-700 px-4 text-base font-semibold lg:px-5";

/** What kind of event this is, and what it is about. Each one searches for more. */
export default function EventTags({
  tags,
  preview = false,
}: {
  tags: string[];
  /** In a form's preview, where a link would lose what was typed. */
  preview?: boolean;
}) {
  if (tags.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      <SectionTitle>Tags</SectionTitle>
      <ul className="flex flex-wrap gap-2 lg:gap-2.5">
        {tags.map((tag) => (
          <li key={tag}>
            {preview ? (
              <span className={tagClasses}>{tag}</span>
            ) : (
              <Link
                href={`/events?q=${encodeURIComponent(tag)}`}
                className={`${tagClasses} hover:bg-night-600`}
              >
                {tag}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
