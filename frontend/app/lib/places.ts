import { apiFetch } from "@/app/lib/api";
import type { PlaceSuggestion } from "@/app/types";

/** Places in and around Montreal that match, or none when Google is not set up. For the club's team only. */
export function suggestPlaces(typed: string, clubId: string): Promise<PlaceSuggestion[]> {
  const query = new URLSearchParams({ q: typed, clubId });
  return apiFetch<PlaceSuggestion[]>(`/api/v1/places/suggestions?${query}`, { auth: true });
}

/**
 * Where Google Maps shows a place. Empty when the club gave only a name, which
 * could be a room or a TBA: Google would guess, and perhaps send people elsewhere.
 */
export function googleMapsUrl({
  name,
  address,
  placeId,
}: {
  name: string | null;
  address: string | null;
  placeId?: string | null;
}): string {
  if (!placeId && !address?.trim()) return "";
  const query = new URLSearchParams({
    api: "1",
    query: [name?.trim(), address?.trim()].filter(Boolean).join(", "),
  });
  if (placeId) query.set("query_place_id", placeId);
  return `https://www.google.com/maps/search/?${query}`;
}
