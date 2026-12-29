import type { ReactNode } from "react";
import SiteShell from "@/app/components/layout/SiteShell";
import { ProtectedRoute } from "@/app/components/ProtectedRoute";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <SiteShell>
      <ProtectedRoute>{children}</ProtectedRoute>
    </SiteShell>
  );
}
