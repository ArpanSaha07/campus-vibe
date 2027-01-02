import { ApiError, apiFetch, apiFetchResponse } from "@/app/lib/api";
import { toEventInstance } from "@/app/lib/adapters";
import { readPreview } from "@/app/lib/image-preview";
import type { ApiEvent, EventDraft, EventDraftFields, EventInstance } from "@/app/types";

// Events a club has not published. Its team's alone, so nothing here is cached.

export function listEventDrafts(clubId: string): Promise<EventDraft[]> {
  return apiFetch<EventDraft[]>(`/api/v1/clubs/${encodeURIComponent(clubId)}/event-drafts`, {
    auth: true,
  });
}

/** Of every club you run, the last changed first. */
export function listMyEventDrafts(): Promise<EventDraft[]> {
  return apiFetch<EventDraft[]>("/api/v1/users/me/event-drafts", { auth: true });
}

/** Events from Instagram that only a platform admin can finish. */
export function listImportedDrafts(): Promise<EventDraft[]> {
  return apiFetch<EventDraft[]>("/api/v1/admin/event-drafts", { auth: true });
}

/** Says whose event one from Instagram is. Platform admins only. */
export function chooseDraftClub(id: number, clubId: string): Promise<EventDraft> {
  return apiFetch<EventDraft>(`/api/v1/event-drafts/${id}/club`, {
    method: "PUT",
    body: JSON.stringify({ clubId }),
    auth: true,
  });
}

/** `null` means no such draft, or not one of yours. */
export async function getEventDraft(id: string): Promise<EventDraft | null> {
  if (!/^\d+$/.test(id)) return null;
  try {
    return await apiFetch<EventDraft>(`/api/v1/event-drafts/${id}`, { auth: true });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return null;
    throw error;
  }
}

export function createEventDraft(clubId: string, fields: EventDraftFields): Promise<EventDraft> {
  return apiFetch<EventDraft>(`/api/v1/clubs/${encodeURIComponent(clubId)}/event-drafts`, {
    method: "POST",
    body: JSON.stringify(fields),
    auth: true,
  });
}

export function updateEventDraft(id: number, fields: EventDraftFields): Promise<EventDraft> {
  return apiFetch<EventDraft>(`/api/v1/event-drafts/${id}`, {
    method: "PUT",
    body: JSON.stringify(fields),
    auth: true,
  });
}

export async function deleteEventDraft(id: number): Promise<void> {
  await apiFetch<void>(`/api/v1/event-drafts/${id}`, { method: "DELETE", auth: true });
}

/** Puts the event up and removes the draft. Answers with the first event when it repeats. */
export async function publishEventDraft(id: number): Promise<EventInstance> {
  return toEventInstance(
    await apiFetch<ApiEvent>(`/api/v1/event-drafts/${id}/publish`, { method: "POST", auth: true }),
  );
}

/**
 * A draft's photos as data URLs. They need the token, which an image's own
 * request cannot carry, so they are fetched here.
 */
export function readDraftPhotos(draft: EventDraft): Promise<string[]> {
  return Promise.all(
    Array.from({ length: draft.imageCount }, async (_, index) => {
      const path = `/api/v1/event-drafts/${draft.id}/images/${index}`;
      return readPreview(await (await apiFetchResponse(path, { auth: true })).blob());
    }),
  );
}

export async function uploadDraftImages(id: number, files: File[]): Promise<void> {
  const body = new FormData();
  files.forEach((file) => body.append("files", file));
  await apiFetch(`/api/v1/event-drafts/${id}/images`, { method: "POST", body, auth: true });
}

/** Changes one stored photo, and answers with the order they are in after it. */
export async function changeDraftPhoto(
  id: number,
  action: "banner" | "remove",
  index: number,
  photos: string[],
): Promise<string[]> {
  const path = `/api/v1/event-drafts/${id}/images/${index}`;
  await (action === "banner"
    ? apiFetch(`${path}/banner`, { method: "PUT", auth: true })
    : apiFetch(path, { method: "DELETE", auth: true }));
  const others = photos.filter((_, i) => i !== index);
  return action === "banner" ? [photos[index], ...others] : others;
}
