import { Info } from "lucide-react";
import LinkedText from "@/app/components/ui/LinkedText";
import SectionTitle from "@/app/components/ui/SectionTitle";
import type { EventNote } from "@/app/types";

/**
 * Up to four plain facts from whoever made the event, such as Bilingual or
 * Step-free entrance.
 */
export default function GoodToKnow({ notes }: { notes: EventNote[] }) {
  if (notes.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 lg:gap-5">
      <SectionTitle>Good to know</SectionTitle>
      <ul className="grid gap-2 lg:grid-cols-2 lg:gap-2.5">
        {notes.slice(0, 4).map((note, index) => (
          <li
            key={note.title}
            className="flex items-center gap-4 rounded-row bg-night-800 p-3.5 lg:px-[22px] lg:py-5"
          >
            <span
              className={`flex h-11 w-11 flex-none items-center justify-center rounded-control text-night-900 lg:h-[52px] lg:w-[52px] ${
                index % 4 === 0 || index % 4 === 3 ? "lit-cyan" : "lit-lavender"
              }`}
            >
              <Info className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-[17px] leading-snug font-bold lg:text-[19px]">{note.title}</h3>
              {note.text && (
                <p className="text-base text-haze-200">
                  <LinkedText text={note.text} />
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
