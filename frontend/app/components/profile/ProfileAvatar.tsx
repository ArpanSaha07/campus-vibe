import { initialsOf } from "@/app/lib/hues";

/**
 * The person's initials on yellow, the same circle as in the header. A
 * placeholder, not a fallback: there is no photo field on `User` and no upload
 * anywhere in the app. Hidden from screen readers, because the name is always
 * printed beside it.
 */
export default function ProfileAvatar({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-24 w-24 flex-none items-center justify-center rounded-full bg-neon-yellow font-display text-3xl font-black text-night-900 ${className}`}
    >
      {initialsOf(name)}
    </span>
  );
}
