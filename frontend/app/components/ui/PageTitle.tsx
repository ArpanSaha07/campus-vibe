import type { ReactNode } from "react";

/** The one h1 of a page that has no banner, with an optional line under it. */
export default function PageTitle({
  children,
  intro,
  className = "",
}: {
  children: ReactNode;
  intro?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <h1 className="font-display text-[26px] leading-[1.12] font-black text-balance break-words lg:text-[44px]">
        {children}
      </h1>
      {intro && <p className="mt-3 max-w-2xl text-[17px] text-haze-100">{intro}</p>}
    </div>
  );
}
