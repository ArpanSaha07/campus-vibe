import { render, screen, within } from "@testing-library/react";
import ProfileHeader from "@/app/components/profile/ProfileHeader";
import { emptyProfile } from "@/app/lib/profile";
import { withStored } from "@/app/lib/profile-options";

jest.mock("@/app/hooks/useInterestCatalogue", () => ({
  useInterestCatalogue: () => ({
    failed: false,
    interests: [{ slug: "board-games", label: "Board games", parentSlug: "games" }],
  }),
}));

jest.mock("next/navigation", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));

const user = { name: "Uma", email: "uma@campus.com", createdAt: "2026-09-01T00:00:00Z" };
const profile = {
  ...emptyProfile(),
  degree: "Bachelor's",
  interests: ["board-games"],
  socialLinks: { instagram: "https://instagram.com/uma", facebook: null, linkedin: null },
};

describe("ProfileHeader", () => {
  it("names the degree in full and lists interests on their own line", () => {
    render(<ProfileHeader user={user} profile={profile} />);
    expect(
      within(screen.getByRole("list", { name: "Studies" })).getByText("Bachelor's degree"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Interests" })).getByText("Board games"),
    ).toBeInTheDocument();
  });

  it("hides what the two switches turn off", () => {
    render(
      <ProfileHeader
        user={user}
        profile={{ ...profile, showInterests: false, showSocialLinks: false }}
      />,
    );
    expect(screen.queryByRole("list", { name: "Interests" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Uma on Instagram" })).not.toBeInTheDocument();
  });
});

describe("withStored", () => {
  const options = [{ value: "PhD", label: "PhD" }];
  it("keeps a stored value the list no longer offers", () => {
    expect(withStored(options, "Diploma").map((option) => option.value)).toEqual(["PhD", "Diploma"]);
    expect(withStored(options, "PhD")).toBe(options);
  });
});
