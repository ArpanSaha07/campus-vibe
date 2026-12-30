import { render, screen, within } from "@testing-library/react";
import ProfileHeader from "@/app/components/profile/ProfileHeader";
import { emptyProfile } from "@/app/lib/profile";
import { withStored } from "@/app/lib/profile-options";

jest.mock("next/navigation", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));

const user = { name: "Uma", email: "uma@campus.com", createdAt: "2026-09-01T00:00:00Z" };
const profile = {
  ...emptyProfile(),
  degree: "Bachelor's",
  socialLinks: { instagram: "https://instagram.com/uma", facebook: null, linkedin: null },
};

describe("ProfileHeader", () => {
  it("names the degree in full", () => {
    render(<ProfileHeader user={user} profile={profile} />);
    expect(
      within(screen.getByRole("list", { name: "Studies" })).getByText("Bachelor's degree"),
    ).toBeInTheDocument();
  });

  it("hides links when their switch is off", () => {
    render(
      <ProfileHeader
        user={user}
        profile={{ ...profile, showSocialLinks: false }}
      />,
    );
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
