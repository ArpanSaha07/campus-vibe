import { HUES, type Hue } from "@/app/lib/hues";
import type { Club, ClubCategory } from "@/app/types";

export interface ClubSection {
  slug: string;
  label: string;
  hue: Hue;
  clubs: Club[];
}

/** Shorter names Arpan chose for this page. The stored label is unchanged. */
const LABELS: Record<string, string> = {
  "athletic-and-recreational-sports": "Sports and Athletics",
  "religion-and-culture": "Culture",
};

const UNSORTED = "more-clubs";

const labelOf = ({ slug, label }: ClubCategory) =>
  LABELS[slug] ?? label.replace(/\s+clubs?$/i, "");

/**
 * Clubs grouped by category in the backend's own order, each category in one
 * tile colour. Clubs nobody has classified come last, so none is ever missing;
 * categories with no clubs are left out.
 */
export function groupClubs(clubs: Club[], categories: ClubCategory[]): ClubSection[] {
  const known = new Set(categories.map((category) => category.slug));
  const unsorted = clubs.filter((club) => !club.category || !known.has(club.category));
  const sections = categories
    .map((category) => ({
      slug: category.slug,
      label: labelOf(category),
      clubs: clubs.filter((club) => club.category === category.slug),
    }))
    .filter((section) => section.clubs.length > 0);
  if (unsorted.length > 0) {
    const label = sections.length > 0 ? "More clubs" : "All clubs";
    sections.push({ slug: UNSORTED, label, clubs: unsorted });
  }
  return sections.map((section, index) => ({ ...section, hue: HUES[index % HUES.length] }));
}

/** Lower case with accents removed, so `quebecois` finds `Québécois`. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

/** Narrows to one category, or `null` for all, and to names holding every typed word. */
export function filterSections(
  sections: ClubSection[],
  slug: string | null,
  query: string,
): ClubSection[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return sections
    .filter((section) => slug === null || section.slug === slug)
    .map((section) => ({
      ...section,
      clubs: section.clubs.filter((club) => words.every((word) => plain(club.name).includes(word))),
    }))
    .filter((section) => section.clubs.length > 0);
}
