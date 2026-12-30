import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Unsubscribe from "@/app/components/unsubscribe/Unsubscribe";

const mockFetch = jest.fn();
jest.mock("@/app/lib/api", () => ({ apiFetch: (...args: unknown[]) => mockFetch(...args) }));

const TOKEN = "weekly-digest.7.signature";

beforeEach(() => mockFetch.mockReset().mockResolvedValue(undefined));

it("turns the email off only when the button is pressed", async () => {
  render(<Unsubscribe token={TOKEN} />);
  expect(screen.getByRole("heading")).toHaveTextContent("Turn off the weekly digest?");
  expect(mockFetch).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole("button", { name: "Turn off" }));
  expect(mockFetch).toHaveBeenCalledWith(`/api/v1/email/unsubscribe?token=${TOKEN}`, {
    method: "POST",
  });
  expect(await screen.findByRole("status")).toHaveTextContent("won't get the weekly digest");
});

it("says so when it fails, and can be tried again", async () => {
  mockFetch.mockRejectedValueOnce(new Error("offline"));
  render(<Unsubscribe token={TOKEN} />);
  await userEvent.click(screen.getByRole("button", { name: "Turn off" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("didn't work");
  await userEvent.click(screen.getByRole("button", { name: "Turn off" }));
  expect(await screen.findByRole("status")).toBeInTheDocument();
});

it.each([undefined, "", "weekly-digest", "toString.7.x"])(
  "points to Settings for a link that was cut short (%s)",
  (token) => {
    render(<Unsubscribe token={token} />);
    expect(screen.getByRole("link", { name: "Email settings" })).toHaveAttribute(
      "href",
      "/profile/edit/notifications",
    );
    expect(screen.queryByRole("button")).toBeNull();
  },
);
