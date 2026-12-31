import type { Metadata } from "next";
import YouScreen from "@/app/components/you/YouScreen";

export const metadata: Metadata = { title: "You · CampusVibe" };

/** The phone's You tab. On desktop its links are behind the avatar. */
export default function YouPage() {
  return <YouScreen />;
}
