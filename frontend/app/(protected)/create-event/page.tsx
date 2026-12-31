import type { Metadata } from "next";
import CreateEvent from "@/app/components/event-form/CreateEvent";

export const metadata: Metadata = { title: "Create an event · CampusVibe" };

// Sign-in is already enforced by (protected)/layout.tsx. The form offers only
// clubs this person runs, and the backend checks canManageClub again.
export default async function CreateEventPage({
  searchParams,
}: {
  searchParams: Promise<{ club?: string | string[] }>;
}) {
  const { club } = await searchParams;
  return <CreateEvent clubId={typeof club === "string" ? club : undefined} />;
}
