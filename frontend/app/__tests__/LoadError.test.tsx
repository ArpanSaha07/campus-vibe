import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoadError from "@/app/components/ui/LoadError";

let mockPath = "/events";
jest.mock("next/navigation", () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
}));

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

describe("LoadError", () => {
  it("says it is our fault and tries again", async () => {
    const retry = jest.fn();
    render(<LoadError error={new Error("503")} retry={retry} />);

    expect(screen.getByRole("heading", { name: "The lights went out" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("brings a way back only where the page would have had its own top bar", () => {
    mockPath = "/events";
    const { unmount } = render(<LoadError error="x" retry={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    unmount();

    mockPath = "/events/42";
    render(<LoadError error="x" retry={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
  });
});
