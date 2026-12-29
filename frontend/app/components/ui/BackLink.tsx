import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** The way up from a page, above its title. */
export default function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-my-1 inline-flex min-h-11 items-center gap-2 self-start text-base font-semibold text-haze-200 transition-colors hover:text-white"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      {children}
    </Link>
  );
}
