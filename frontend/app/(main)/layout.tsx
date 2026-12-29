import type { ReactNode } from "react";
import SiteShell from "@/app/components/layout/SiteShell";

export default function MainLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
