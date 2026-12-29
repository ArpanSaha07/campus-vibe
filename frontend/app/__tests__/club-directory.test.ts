import { filterSections, groupClubs } from "@/app/lib/club-directory";
import { makeClub } from "@/app/test-utils/fixtures";
import type { ClubCategory } from "@/app/types";

const categories = [
  { slug: "athletic-and-recreational-sports", label: "Athletic and Recreational Sports Clubs" },
  { slug: "fine-art", label: "Fine Art, Dance, and Performance Clubs" },
  { slug: "health", label: "Health and Wellness Clubs" },
] as ClubCategory[];

const clubs = [
  makeClub("ski", "Ski Club", "athletic-and-recreational-sports"),
  makeClub("film", "Cinéma Québécois", "fine-art"),
  makeClub("drama", "Drama Troupe", "fine-art"),
  makeClub("new", "Brand New Club"),
  makeClub("odd", "Odd Club", "a-category-nobody-knows"),
];

const names = (sections: { clubs: { name: string }[] }[]) =>
  sections.flatMap((section) => section.clubs.map((club) => club.name));

describe("groupClubs", () => {
  it("groups by category, leaves out empty ones and never loses a club", () => {
    const sections = groupClubs(clubs, categories);
    expect(sections.map((s) => s.label)).toEqual([
      "Sports and Athletics",
      "Fine Art, Dance, and Performance",
      "More clubs",
    ]);
    expect(names(sections)).toHaveLength(clubs.length);
  });

  it("is one plain list when the categories could not be loaded", () => {
    const sections = groupClubs(clubs, []);
    expect(sections.map((s) => s.label)).toEqual(["All clubs"]);
    expect(sections[0].clubs).toHaveLength(clubs.length);
  });
});

describe("filterSections", () => {
  const sections = groupClubs(clubs, categories);

  it("finds a name whatever its case and accents, in any word order", () => {
    expect(names(filterSections(sections, null, "quebecois CINEMA"))).toEqual(["Cinéma Québécois"]);
  });

  it("narrows by category and name together, and drops empty sections", () => {
    expect(names(filterSections(sections, "fine-art", ""))).toEqual(["Cinéma Québécois", "Drama Troupe"]);
    expect(filterSections(sections, "fine-art", "ski")).toEqual([]);
  });
});
