"use client";

import { useState } from "react";
import type { FormPhoto } from "@/app/components/ui/EditablePhotos";
import { parseApiError } from "@/app/lib/auth-errors";
import { readPreview } from "@/app/lib/image-preview";
import { validateImageFile } from "@/app/lib/validators/clubValidator";

/**
 * The photos of an event or a club while it is being edited. The first is the
 * banner (Arpan, 2026-09-15), stored as its position, so choosing one is a
 * reorder.
 *
 * Photos already stored change on the server at once: they are objects there,
 * not form fields. New picks wait for the save, and go up in their order, which
 * becomes the stored order.
 */
export function useFormPhotos({
  initial,
  max,
  owner,
  changeStored,
  revalidate,
}: {
  /** Browser URLs, through the adapter (BUG-042). */
  initial: string[];
  max: number;
  /** `An event`, for the message about too many. */
  owner: string;
  /** Changes one stored photo and answers with what is stored after it. */
  changeStored: (action: "banner" | "remove", index: number, stored: string[]) => Promise<string[]>;
  /** Refreshes the public pages. */
  revalidate: () => Promise<void>;
}) {
  const [stored, setStored] = useState(initial);
  const [picks, setPicks] = useState<{ file: File; src: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Emptied, or picking the same file again after removing it does nothing.
    event.target.value = "";
    const room = Math.max(0, max - stored.length - picks.length);
    const refused = files.find((file) => !validateImageFile(file).valid);
    const usable = files.filter((file) => validateImageFile(file).valid);
    setError(
      refused
        ? `${refused.name}: ${validateImageFile(refused).error}`
        : usable.length > room
          ? `${owner} can have ${max} photos, so the rest were left out.`
          : "",
    );
    const added = await Promise.all(
      usable.slice(0, room).map(async (file) => ({ file, src: await readPreview(file) })),
    );
    setPicks((prev) => [...prev, ...added]);
  }

  async function change(action: "banner" | "remove", index: number) {
    setBusy(true);
    setError("");
    try {
      setStored(await changeStored(action, index, stored));
    } catch (err) {
      const fallback =
        action === "banner" ? "The banner didn't change." : "That photo wasn't removed.";
      setError(parseApiError(err, fallback));
      return;
    } finally {
      setBusy(false);
    }
    try {
      await revalidate();
    } catch {
      // The public pages catch up within five minutes.
    }
  }

  const photos: FormPhoto[] = [
    ...stored.map((src, index) => ({
      // Not the source: a draft may hold the same photo twice.
      key: `stored-${index}-${src.slice(-40)}`,
      src,
      onRemove: () => void change("remove", index),
      onMakeBanner: () => void change("banner", index),
    })),
    ...picks.map(({ src }, index) => ({
      key: `${index}-${src.length}`,
      src,
      onRemove: () => setPicks((prev) => prev.filter((_, i) => i !== index)),
      // Stored photos come first until the save, so a new one cannot lead yet.
      onMakeBanner:
        stored.length === 0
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
    hasStored: stored.length > 0,
    /** After a save that stays on the page: the picks are stored photos now. */
    reset: (next: string[]) => {
      setStored(next);
      setPicks([]);
    },
  };
}
