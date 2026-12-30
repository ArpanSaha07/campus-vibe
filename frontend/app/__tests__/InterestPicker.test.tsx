import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InterestPicker from "@/app/components/profile/edit/InterestPicker";

const row = (slug: string, label: string, parentSlug: string | null = null) => ({
  slug,
  label,
  parentSlug,
});
jest.mock("@/app/hooks/useInterestCatalogue", () => ({
  useInterestCatalogue: () => ({
    failed: false,
    interests: [
      row("music", "Music"),
      row("games", "Games"),
      row("jazz", "Jazz", "music"),
      row("choir", "Choir", "music"),
      row("chess", "Chess", "games"),
      row("board-games", "Board games", "games"),
    ],
  }),
}));

function Picker({ start = [], max }: { start?: string[]; max?: number }) {
  const [selected, setSelected] = useState<string[]>(start);
  return <InterestPicker selected={selected} onChange={setSelected} max={max} />;
}

const offered = () =>
  within(screen.getByRole("list", { name: "Interests to add" }))
    .getAllByRole("button")
    .map((button) => button.textContent);

describe("InterestPicker", () => {
  it("shows one category at a time", async () => {
    render(<Picker />);
    expect(offered()).toEqual(["Jazz", "Choir"]);
    await userEvent.click(screen.getByRole("button", { name: "Games" }));
    expect(offered()).toEqual(["Chess", "Board games"]);
  });

  it("moves an interest between the two lists", async () => {
    render(<Picker />);
    await userEvent.click(screen.getByRole("button", { name: "Add Jazz" }));
    expect(screen.getByText("You picked 1")).toBeInTheDocument();
    expect(offered()).toEqual(["Choir"]);
    await userEvent.click(screen.getByRole("button", { name: "Remove Jazz" }));
    expect(offered()).toEqual(["Jazz", "Choir"]);
  });

  it("searches every category, not only the open one", async () => {
    render(<Picker />);
    await userEvent.type(screen.getByLabelText("Add more"), "game");
    expect(offered()).toEqual(["Board games"]);
  });

  it("stops at the limit but still lets one go", () => {
    render(<Picker start={["jazz"]} max={1} />);
    expect(screen.getByRole("button", { name: "Add Choir" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove Jazz" })).toBeEnabled();
  });

  it("keeps a retired interest visible, so it can be removed", () => {
    render(<Picker start={["polka"]} />);
    expect(screen.getByRole("button", { name: "Remove polka" })).toBeInTheDocument();
  });
});
