"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { IconInput } from "@/app/components/ui/FormField";
import { suggestPlaces } from "@/app/lib/places";
import type { PlaceSuggestion } from "@/app/types";

const DEBOUNCE_MS = 300;
/** Each request is billed, and two letters find nothing useful. */
const MIN_LENGTH = 3;

/**
 * The place of an event, with Google's suggestions under it. They are only a
 * help: any other text is kept as typed, and without them this is a plain field.
 */
export default function PlaceField({
  id,
  value,
  clubId,
  onType,
  onPick,
  disabled,
  invalid,
}: {
  id: string;
  value: string;
  /** Suggestions are for people who run this club. Empty means none. */
  clubId: string;
  onType: (place: string) => void;
  onPick: (place: PlaceSuggestion) => void;
  disabled: boolean;
  invalid: boolean;
}) {
  const [places, setPlaces] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  /** What to look up. Not `value`, which also changes when a place is picked. */
  const [typed, setTyped] = useState("");
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const query = typed.trim();
    if (query.length < MIN_LENGTH || !clubId) return;
    let stale = false;
    const timer = setTimeout(async () => {
      // A failure is not worth a message: the text they typed still counts.
      const found = await suggestPlaces(query, clubId).catch(() => []);
      if (stale) return;
      setPlaces(found);
      setActive(-1);
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [typed, clubId]);

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  const shown = open && !disabled && places.length > 0;

  function type(next: string) {
    onType(next);
    setTyped(next);
    setOpen(true);
    if (next.trim().length < MIN_LENGTH) setPlaces([]);
  }

  function pick(place: PlaceSuggestion) {
    onPick(place);
    // Also drops a request still on its way.
    setTyped("");
    setPlaces([]);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!shown) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      // One stop past either end is the field itself.
      setActive((at) => ((at + 1 + step + places.length + 1) % (places.length + 1)) - 1);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(places[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <IconInput
        Icon={MapPin}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
        value={value}
        onChange={(e) => type(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        maxLength={200}
        disabled={disabled}
        aria-required="true"
        aria-invalid={invalid}
      />
      {shown && (
        <div
          // Keeps the focus, and so the list, while one is pressed.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-card bg-night-600 shadow-panel"
        >
          <ul ref={listRef} id={`${id}-list`} role="listbox" aria-label="Suggested places" className="max-h-80 overflow-y-auto p-2">
            {places.map((place, index) => (
              <li
                key={place.placeId}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                onClick={() => pick(place)}
                className={`flex min-h-11 cursor-pointer flex-col justify-center rounded-xl px-3 py-2 hover:bg-night-500 ${
                  index === active ? "bg-night-500" : ""
                }`}
              >
                <span className="font-semibold">{place.name}</span>
                {place.address && <span className="text-sm text-haze-200">{place.address}</span>}
              </li>
            ))}
          </ul>
          {/* Google asks for its name beside its places when there is no map. */}
          <p translate="no" className="px-5 pb-3 text-right text-sm font-normal text-white">
            Google Maps
          </p>
        </div>
      )}
    </div>
  );
}
