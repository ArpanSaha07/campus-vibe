import type { ReactNode } from "react";

/** The one h1 of a page that has no banner, with an optional line under it. */
export default function PageTitle({
  children,
  intro,
  size = "md",
  className = "",
}: {
  children: ReactNode;
  intro?: ReactNode;
  /** `lg` for a short title that opens a main page. */
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div className={className}>
      <h1 className={`font-display leading-[1.12] font-black text-balance break-words ${
          size === "lg" ? "text-[34px] lg:text-[52px]" : "text-[26px] lg:text-[44px]"
        }`}>
        {children}
      </h1>
      {intro && <p className="mt-3 max-w-2xl text-[17px] text-haze-100">{intro}</p>}
    </div>
  );
}
