/** How many things wait for an answer, at the end of a menu row. */
export default function CountBadge({ count }: { count: number }) {
  return (
    <span className="flex h-[26px] min-w-[26px] flex-none items-center justify-center rounded-lg bg-neon-yellow px-2 text-sm font-bold text-night-900">
      {count}
    </span>
  );
}
