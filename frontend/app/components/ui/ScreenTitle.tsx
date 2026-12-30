import type { ReactNode } from "react";
import BackButton from "@/app/components/ui/BackButton";

/**
 * The h1 of a personal page. On a phone it is a title row with a back arrow, in
 * place of the site header, so list the page in `hidesPhoneHeader` as well.
 */
export default function ScreenTitle({
  children,
  backTo,
  action,
  phoneOnly = false,
  close,
}: {
  children: ReactNode;
  /** Where back goes for someone who opened the page directly. */
  backTo?: string;
  /** At the end of the row, such as a date picker. */
  action?: ReactNode;
  /** For a page whose desktop title is something else. */
  phoneOnly?: boolean;
  /** A cross in place of the back arrow. */
  close?: boolean;
}) {
  return (
    <div
      className={`-ml-2.5 flex min-h-16 items-center gap-1 lg:ml-0 lg:min-h-0 ${phoneOnly ? "lg:hidden" : ""}`}
    >
      <BackButton fallback={backTo} close={close} className="h-11 w-11 flex-none lg:hidden" />
      <h1 className="font-display min-w-0 text-xl leading-tight font-bold break-words lg:text-[52px] lg:leading-[1.05] lg:font-black">
        {children}
      </h1>
      {action && <div className="ml-auto flex-none pl-2">{action}</div>}
    </div>
  );
}
