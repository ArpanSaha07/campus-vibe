"use client";

import { useState } from "react";
import { toEventInstance } from "@/app/lib/adapters";
import { parseApiError } from "@/app/lib/auth-errors";
import { revalidateEvents } from "@/app/lib/actions/revalidate";
import { MAX_EVENT_PHOTOS, deleteEventImage, setEventBanner } from "@/app/lib/event";
import { readPreview } from "@/app/lib/image-preview";
import { validateImageFile } from "@/app/lib/validators/clubValidator";
import type { FormPhoto } from "@/app/components/event-form/EventPhotosField";
import type { ApiEvent } from "@/app/types";

/**
 * An event's photos while it is being edited. The first is the banner (Arpan,
 * 2026-09-15), stored as its position, so choosing one is a reorder.
 *
 * Photos already on the event change on the server at once: they are stored
 * objects, not form fields. New picks wait for the save, and go up in their
 * order, which becomes the stored order.
 */
export function useEventPhotos(initial?: ApiEvent) {
  /** The event as the server last answered, for its stored photos. */
  const [stored, setStored] = useState(initial);
  const [picks, setPicks] = useState<{ file: File; src: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Browser URLs for the stored keys, through the adapter (BUG-042).
  const storedSrcs = stored && stored.images.length > 0 ? toEventInstance(stored).images : [];

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Emptied, or picking the same file again after removing it does nothing.
    event.target.value = "";
    const room = MAX_EVENT_PHOTOS - storedSrcs.length - picks.length;
    const refused = files.find((file) => !validateImageFile(file).valid);
    const usable = files.filter((file) => validateImageFile(file).valid);
    setError(
      refused
        ? `${refused.name}: ${validateImageFile(refused).error}`
        : usable.length > room
          ? `An event can have ${MAX_EVENT_PHOTOS} photos, so the rest were left out.`
          : "",
    );
    const added = await Promise.all(
      usable.slice(0, room).map(async (file) => ({ file, src: await readPreview(file) })),
    );
    setPicks((prev) => [...prev, ...added]);
  }

  async function changeStored(action: "banner" | "remove", index: number) {
    if (!stored) return;
    setBusy(true);
    setError("");
    try {
      const change = action === "banner" ? setEventBanner : deleteEventImage;
      setStored(await change(String(stored.id), index));
    } catch (err) {
      const fallback = action === "banner" ? "The banner didn't change." : "That photo wasn't removed.";
      setError(parseApiError(err, fallback));
      return;
    } finally {
      setBusy(false);
    }
    try {
      await revalidateEvents();
    } catch {
      // The public pages catch up within five minutes.
    }
  }

  const photos: FormPhoto[] = [
    ...storedSrcs.map((src, index) => ({
      key: src,
      src,
      onRemove: () => void changeStored("remove", index),
      onMakeBanner: () => void changeStored("banner", index),
    })),
    ...picks.map(({ src }, index) => ({
      key: `${index}-${src.length}`,
      src,
      onRemove: () => setPicks((prev) => prev.filter((_, i) => i !== index)),
      // Stored photos come first until the save, so a new one cannot lead yet.
      onMakeBanner:
        storedSrcs.length === 0
          ? () => setPicks((prev) => [prev[index], ...prev.filter((_, i) => i !== index)])
          : undefined,
    })),
  ];

  return {
    photos,
    pick,
    busy,
    error,
    files: picks.map(({ file }) => file),
    hasStored: storedSrcs.length > 0,
  };
}
