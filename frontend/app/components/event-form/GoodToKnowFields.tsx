"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import AddButton from "@/app/components/event-form/AddButton";
import { inputClasses } from "@/app/components/ui/FormField";
import { MAX_NOTES } from "@/app/lib/event-form";
import type { EventNote } from "@/app/types";

const SUGGESTED = ["Age", "What to wear", "What to bring", "Food"];

/** The Good to know facts: a heading and a line each, up to four. */
export default function GoodToKnowFields({
  notes,
  onChange,
  error,
  disabled,
}: {
  notes: EventNote[];
  onChange: (notes: EventNote[]) => void;
  error?: string;
  disabled?: boolean;
}) {
  const list = useRef<HTMLUListElement>(null);

  const edit = (index: number, change: Partial<EventNote>) =>
    onChange(notes.map((note, i) => (i === index ? { ...note, ...change } : note)));

  function add(title: string) {
    onChange([...notes, { title, text: "" }]);
    // Into the half that is still empty.
    requestAnimationFrame(() => {
      const inputs = list.current?.querySelectorAll<HTMLInputElement>("li:last-child input");
      inputs?.[title ? 1 : 0]?.focus();
    });
  }

  return (
    <>
      {notes.length > 0 && (
        <ul ref={list} className="flex flex-col gap-3 lg:gap-5">
          {notes.map((note, index) => {
            const half = Boolean(error) && !note.title.trim() !== !note.text.trim();
            const name = note.title.trim() || `fact ${index + 1}`;
            return (
              <li
                key={index}
                className="grid grid-cols-[minmax(0,1fr)_44px] items-center gap-2 rounded-xl bg-night-800 p-3 lg:grid-cols-[180px_minmax(0,1fr)_44px] lg:bg-transparent lg:p-0"
              >
                <input
                  type="text"
                  value={note.title}
                  onChange={(event) => edit(index, { title: event.target.value })}
                  maxLength={40}
                  placeholder="Heading"
                  aria-label={`Fact ${index + 1}, heading`}
                  aria-invalid={half && !note.title.trim()}
                  disabled={disabled}
                  className={`${inputClasses} max-lg:font-semibold`}
                />
                <input
                  type="text"
                  value={note.text}
                  onChange={(event) => edit(index, { text: event.target.value })}
                  maxLength={120}
                  placeholder="What people should know"
                  aria-label={`Fact ${index + 1}, text`}
                  aria-invalid={half && !note.text.trim()}
                  disabled={disabled}
                  className={`${inputClasses} max-lg:col-span-2 max-lg:row-start-2`}
                />
                <button
                  type="button"
                  onClick={() => onChange(notes.filter((_, i) => i !== index))}
                  aria-label={`Remove ${name}`}
                  disabled={disabled}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control bg-night-600 hover:bg-night-500"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="-mt-3 text-sm text-neon-red">{error}</p>}
      {notes.length < MAX_NOTES && (
        <div className="flex flex-wrap gap-2">
          {SUGGESTED.filter((title) => !notes.some((note) => note.title === title)).map((title) => (
            <AddButton key={title} onClick={() => add(title)} disabled={disabled}>
              {title}
            </AddButton>
          ))}
          <AddButton onClick={() => add("")} disabled={disabled}>
            Something else
          </AddButton>
        </div>
      )}
    </>
  );
}
