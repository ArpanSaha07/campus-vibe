import type { ReactNode } from "react";

/** The dark surface of a redesigned page, filling the space the shell leaves. */
export default function NightPage({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <main className={`night w-full flex-1 ${className}`}>{children}</main>;
}
