"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/app/components/ui/Button";
import { sectionId } from "@/app/components/legal/section-id";

/** How far down the screen a section has to start before it is the one being read. */
const READING_LINE = 120;

/** The number of the section being read, counting from 1. */
function readingNow(count: number): number {
  const tops = Array.from(
    { length: count },
    (_, i) => document.getElementById(sectionId(i + 1))?.getBoundingClientRect().top ?? Infinity,
  );
  const page = document.documentElement;
  const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2;
  if (atEnd) {
    // The last few sections never reach the top, so the one just picked wins.
    const picked = tops.findIndex((_, i) => window.location.hash === `#${sectionId(i + 1)}`);
    return picked >= 0 && tops[picked] >= 0 ? picked + 1 : count;
  }
  return Math.max(1, tops.filter((top) => top <= READING_LINE).length);
}

/**
 * The sections of a legal page: a column that stays beside the text from lg up,
 * a "Jump to a section" button on a phone. Entry i links to section i + 1.
 */
export default function LegalContents({ titles }: { titles: string[] }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(1);

  useEffect(() => {
    const update = () => setCurrent(readingNow(titles.length));
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("hashchange", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("hashchange", update);
    };
  }, [titles.length]);

  return (
    <nav
      aria-label="On this page"
      className="scrollbar-none mt-3.5 lg:sticky lg:top-6 lg:-m-1 lg:max-h-[calc(100vh-3rem)] lg:w-[308px] lg:flex-none lg:overflow-y-auto lg:p-1"
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="legal-sections"
        className={buttonClasses("ghost", "md", "w-full lg:hidden")}
      >
        <span className="flex-1 text-left">Jump to a section</span>
        <ChevronDown className={`h-5 w-5 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <ol
        id="legal-sections"
        className={`${open ? "flex" : "hidden"} mt-2 flex-col gap-0.5 rounded-card bg-night-800 p-2 lg:mt-0 lg:flex lg:rounded-none lg:bg-transparent lg:p-0`}
      >
        {titles.map((title, index) => (
          <li key={title}>
            <a
              href={`#${sectionId(index + 1)}`}
              aria-current={current === index + 1 ? "location" : undefined}
              onClick={() => setOpen(false)}
              className={`flex min-h-11 items-center rounded-control px-3.5 py-1 text-base ${
                current === index + 1
                  ? "bg-night-600 font-semibold text-white"
                  : "text-haze-200 hover:bg-night-700 hover:text-white"
              }`}
            >
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
