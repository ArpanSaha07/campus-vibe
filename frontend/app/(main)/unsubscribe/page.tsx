import type { Metadata } from "next";
import Unsubscribe from "@/app/components/unsubscribe/Unsubscribe";
import Page from "@/app/components/ui/Page";

export const metadata: Metadata = {
  title: "Unsubscribe · CampusVibe",
  robots: { index: false },
  // The address holds a token that works without signing in.
  referrer: "no-referrer",
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return (
    <Page width="reading">
      <Unsubscribe token={typeof token === "string" ? token : undefined} />
    </Page>
  );
}
