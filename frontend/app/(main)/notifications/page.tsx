import type { Metadata } from "next";
import NightPage from "@/app/components/night/NightPage";
import NotificationsScreen from "@/app/components/notifications/NotificationsScreen";

export const metadata: Metadata = { title: "Notifications · CampusVibe" };

export default function NotificationsPage() {
  return (
    <NightPage className="flex flex-col">
      <NotificationsScreen />
    </NightPage>
  );
}
