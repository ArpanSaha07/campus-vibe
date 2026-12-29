'use client';

import { useAuth } from '@/app/lib/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Page from '@/app/components/ui/Page';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      // Home with the modal raised, rather than opening it in place: this
      // component renders null when signed out, so opening it here would put the
      // card over a blank page. `replace` so Back does not land them straight
      // back on the route they were just turned away from.
      router.replace('/?auth=login');
    }
  }, [isAuthenticated, loading, router]);

  if (loading) {
    return (
      <Page width="site">
        <p className="text-haze-200">Loading…</p>
      </Page>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
