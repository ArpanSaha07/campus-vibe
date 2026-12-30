import { hueAt, LIT } from "@/app/lib/hues";

/** Interests as a lit floor. */
export default function VibeTiles({ labels }: { labels: string[] }) {
  return (
    <ul
      aria-label="My vibe"
      className="grid grid-cols-2 gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]"
    >
      {labels.map((label, index) => (
        <li
          key={label}
          className={`font-display flex min-h-[84px] items-end rounded-control p-3 text-[13px] leading-tight font-bold text-night-900 min-[360px]:text-[15px] lg:min-h-[124px] ${LIT[hueAt(index)]}`}
        >
          <span lang="en" className="min-w-0 break-words hyphens-auto">
            {label}
          </span>
        </li>
      ))}
    </ul>
  );
}
