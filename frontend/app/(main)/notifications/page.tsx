import type { Metadata } from "next";
import Page from "@/app/components/ui/Page";
import NotificationsScreen from "@/app/components/notifications/NotificationsScreen";

export const metadata: Metadata = { title: "Notifications · CampusVibe" };

export default function NotificationsPage() {
  return (
    <Page className="flex flex-col">
      <NotificationsScreen />
    </Page>
  );
}
