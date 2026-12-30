"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { chipClasses } from "@/app/components/ui/FilterChip";
import { iconInputClasses } from "@/app/components/ui/FormField";
import Button from "@/app/components/ui/Button";

const MAX_SUBJECTS = 12;

/**
 * Free-text subject chips.
 *
 * Free text, unlike interests, because nobody can enumerate every course and
 * programme a university offers — and a picker that cannot express what you
 * study is worse than a box you type into.
 *
 * Enter adds, so the common case never touches the mouse. A bare input inside a
 * form would submit the form instead, which is why this is a button plus a
 * keydown handler rather than a nested form of its own.
 */
export default function SubjectPicker({
  subjects,
  onChange,
}: {
  subjects: string[];
  onChange: (subjects: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  const trimmed = draft.trim();
  // Case-insensitive: Calculus and calculus are the same subject typed by the
  // same person on two different days, not two subjects.
  const duplicate = subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase());
  const full = subjects.length >= MAX_SUBJECTS;
  const canAdd = trimmed.length > 0 && !duplicate && !full;

  function add() {
    if (!canAdd) return;
    onChange([...subjects, trimmed]);
    setDraft("");
  }

  return (
    <div>
      <label htmlFor="subject-input" className="block text-base font-semibold text-white">
        Subjects
      </label>

      <div className="relative mt-2 flex gap-2">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-haze-200"
          aria-hidden="true"
        />
        <input
          id="subject-input"
          type="text"
          value={draft}
          maxLength={60}
          disabled={full}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
          placeholder={full ? "That is plenty of subjects" : "Type a subject, like Biology"}
          aria-describedby="subject-hint"
          className={iconInputClasses}
        />
        {/* Only once there is something to add; Enter does the same. */}
        {trimmed && (
          <Button tone="ghost" onClick={add} disabled={!canAdd}>
            Add
          </Button>
        )}
      </div>

      <p id="subject-hint" aria-live="polite" className="text-sm text-haze-200">
        {(duplicate || full) && (
          <span className="mt-1.5 block">
            {duplicate
              ? "You have already added that one."
              : `${MAX_SUBJECTS} is the limit. Remove one to add another.`}
          </span>
        )}
      </p>

      {subjects.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {subjects.map((subject) => (
            <li key={subject}>
              <button
                type="button"
                onClick={() => onChange(subjects.filter((value) => value !== subject))}
                aria-label={`Remove ${subject}`}
                className={`${chipClasses(true)} inline-flex items-center gap-1.5`}
              >
                {subject}
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
