import { render, screen, within } from "@testing-library/react";
import ClubSocialLinks from "@/app/components/club/ClubSocialLinks";

test("each link carries a tooltip with its name, and keeps its full label", () => {
  render(
    <ClubSocialLinks
      name="Chess Club"
      links={{
        instagram: "chess",
        facebook: "https://facebook.com/chess",
        linkedin: "https://linkedin.com/company/chess",
        linktree: "https://linktr.ee/chess",
        website: "https://chess.example.com",
        email: "chess@example.com",
      }}
    />,
  );

  const rows = screen.getAllByRole("listitem").map((item) => [
    item.textContent,
    within(item).getByRole("link").getAttribute("aria-label"),
  ]);
  expect(rows).toEqual([
    ["Instagram", "Chess Club on Instagram"],
    ["Facebook", "Chess Club on Facebook"],
    ["LinkedIn", "Chess Club on LinkedIn"],
    ["Linktree", "Chess Club on Linktree"],
    ["Website", "Chess Club website"],
    ["Email us", "Chess Club email"],
  ]);
});
