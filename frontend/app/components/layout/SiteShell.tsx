import type { ReactNode } from "react";
import SiteFooter from "@/app/components/layout/SiteFooter";
import SiteHeader from "@/app/components/layout/SiteHeader";
import TabBar from "@/app/components/layout/TabBar";

/** Header, page, footer and phone tab bar: the frame around every page but the planner. */
export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter />
      <TabBar />
    </div>
  );
}
