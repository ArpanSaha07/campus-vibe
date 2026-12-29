import type { ReactNode } from "react";

const space = "pt-6 pb-10 lg:pt-10 lg:pb-20";

const widths = {
  /** Edge to edge, for a page that lays out its own photos and gutters. */
  bleed: "w-full",
  /** The site's width and gutters: most pages. */
  site: `page-width ${space}`,
  /** One comfortable column, for forms and long text. */
  reading: `mx-auto w-full max-w-[816px] px-4 lg:px-6 ${space}`,
};

/** A page's main area, filling the space the shell leaves. */
export default function Page({
  children,
  width = "bleed",
  className = "",
}: {
  children: ReactNode;
  width?: keyof typeof widths;
  className?: string;
}) {
  return <main className={`flex-1 ${widths[width]} ${className}`}>{children}</main>;
}
