"use client";

import { useState } from "react";
import { X } from "lucide-react";
import AddButton from "@/app/components/ui/AddButton";
import InterestPicker from "@/app/components/profile/edit/InterestPicker";
import Button from "@/app/components/ui/Button";
import Sheet from "@/app/components/ui/Sheet";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";

/** The chosen interests as chips to take off, and one button that opens the full list. */
export default function InterestChips({
  title,
  selected,
  onChange,
  max,
  disabled,
}: {
  title: string;
  /** Catalogue slugs. */
  selected: string[];
  onChange: (slugs: string[]) => void;
  max: number;
  disabled: boolean;
}) {
  const { interests } = useInterestCatalogue();
  const [adding, setAdding] = useState(false);
  const labelOf = (slug: string) => interests?.find((interest) => interest.slug === slug)?.label ?? slug;

  return (
    <div role="group" aria-label={title}>
      <p className="font-semibold">{title}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {selected.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => onChange(selected.filter((value) => value !== slug))}
            disabled={disabled}
            aria-label={`Remove ${labelOf(slug)}`}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control bg-neon-yellow pr-3 pl-4 text-left font-semibold text-night-900 hover:bg-neon-yellow-bright disabled:opacity-60"
          >
            {labelOf(slug)}
            <X className="h-[18px] w-[18px] flex-none" strokeWidth={2.5} aria-hidden="true" />
          </button>
        ))}
        <AddButton onClick={() => setAdding(true)} disabled={disabled}>
          Add
        </AddButton>
      </div>
      {adding && (
        <Sheet title={title} onClose={() => setAdding(false)}>
          <InterestPicker selected={selected} onChange={onChange} max={max} />
          <Button tone="white" onClick={() => setAdding(false)} className="flex-none">
            Done
          </Button>
        </Sheet>
      )}
    </div>
  );
}
