"use client";

import { useState } from "react";
import LinkedText from "@/app/components/ui/LinkedText";
import SectionTitle from "@/app/components/ui/SectionTitle";

/** Past this a phone shows the start and Read more. */
const LONG = 220;

export default function EventDetails({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG;

  return (
    <section className="flex flex-col items-start gap-3 lg:gap-5">
      <SectionTitle>Details</SectionTitle>
      <p
        className={`max-w-[700px] text-lg leading-relaxed break-words whitespace-pre-line text-haze-100 lg:text-[19px] ${
          long && !open ? "max-lg:line-clamp-4" : ""
        }`}
      >
        <LinkedText text={text || "The club has not written anything about this one yet."} />
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="min-h-11 cursor-pointer text-[17px] font-semibold text-haze-200 hover:text-white lg:hidden"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </section>
  );
}
