import { splitLinks } from "@/app/lib/links";

/** What a club wrote, with every link in it opening in a new tab. */
export default function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map((part, index) =>
    part.href ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="wrap-anywhere text-neon-lavender underline underline-offset-4 hover:text-white"
      >
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}
