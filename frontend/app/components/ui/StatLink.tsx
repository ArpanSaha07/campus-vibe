import Link from "next/link";
import { LIT, type Hue } from "@/app/lib/hues";

/** One count on a lit tile, leading to what it counts. */
export default function StatLink({
  value,
  label,
  shortLabel = label,
  hue,
  href,
}: {
  /** Null while it loads. */
  value: number | null;
  label: string;
  /** For a phone, where three stand in a row. */
  shortLabel?: string;
  hue: Hue;
  href: string;
}) {
  const text = value?.toLocaleString("en-US") ?? "…";
  return (
    <Link
      href={href}
      className={`flex min-h-[104px] flex-col justify-between rounded-row p-3 text-night-900 lg:min-h-[164px] lg:p-5 ${LIT[hue]}`}
    >
      <span
        className={`font-display leading-none font-black xl:text-[52px] ${
          text.length > 5 ? "text-base lg:text-3xl" : "text-xl min-[360px]:text-[25px] lg:text-[40px]"
        }`}
      >
        {text}
      </span>
      <span className="text-sm leading-tight font-semibold min-[360px]:text-[15px] lg:text-lg">
        <span className="lg:hidden">{shortLabel}</span>
        <span className="hidden lg:inline">{label}</span>
      </span>
    </Link>
  );
}
