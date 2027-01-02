import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import HomepageCheckbox from "@/app/components/event-page/HomepageCheckbox";
import { revalidateEvents } from "@/app/lib/actions/revalidate";
import { listHomepageEvents, setOnHomepage } from "@/app/lib/event";
import { makeEvent } from "@/app/test-utils/fixtures";

let roles: string[];
jest.mock("@/app/lib/auth-context", () => ({ useAuth: () => ({ user: { roles } }) }));
jest.mock("@/app/lib/actions/revalidate", () => ({ revalidateEvents: jest.fn(async () => {}) }));
jest.mock("@/app/lib/event", () => ({ listHomepageEvents: jest.fn(), setOnHomepage: jest.fn() }));

const event = makeEvent(1, "2099-09-17T16:00:00Z");
const five = [2, 3, 4, 5, 6].map((id) => makeEvent(id, "2099-09-18T16:00:00Z"));
const box = () => screen.getByRole("checkbox", { name: "Show on homepage" });
const choose = (events: unknown[]) => (listHomepageEvents as jest.Mock).mockResolvedValue(events);

beforeEach(() => {
  jest.clearAllMocks();
  roles = ["ROLE_USER", "ROLE_ADMIN"];
  (setOnHomepage as jest.Mock).mockResolvedValue(undefined);
  choose([]);
});

it("is there for a platform admin only, and not once the event is over", () => {
  roles = ["ROLE_USER"];
  const { container, rerender } = render(<HomepageCheckbox event={event} />);
  expect(container).toBeEmptyDOMElement();
  roles = ["ROLE_ADMIN"];
  rerender(<HomepageCheckbox event={makeEvent(1, "2020-09-17T16:00:00Z")} />);
  expect(container).toBeEmptyDOMElement();
  expect(listHomepageEvents).not.toHaveBeenCalled();
});

it("puts the event on the homepage and takes it off", async () => {
  choose(five.slice(0, 2));
  render(<HomepageCheckbox event={event} />);
  expect(await screen.findByText(/2 of 5 places taken/)).toBeInTheDocument();

  await userEvent.click(box());
  expect(setOnHomepage).toHaveBeenLastCalledWith("1", true);
  expect(box()).toBeChecked();
  expect(screen.getByText(/3 of 5 places taken/)).toBeInTheDocument();
  expect(revalidateEvents).toHaveBeenCalledTimes(1);

  await userEvent.click(box());
  expect(setOnHomepage).toHaveBeenLastCalledWith("1", false);
  expect(box()).not.toBeChecked();
});

it("names the five when there is no place left", async () => {
  choose(five);
  render(<HomepageCheckbox event={event} />);
  expect(await screen.findByRole("link", { name: "Event 2" })).toHaveAttribute("href", "/events/event-2-abc123");
  expect(screen.getAllByRole("link")).toHaveLength(5);
  expect(box()).toBeDisabled();
});

it("is ticked on every date of a chosen repeating event", async () => {
  choose([...five.slice(1), makeEvent(2, "2099-09-10T16:00:00Z", { seriesId: "s" })]);
  render(<HomepageCheckbox event={makeEvent(1, "2099-09-17T16:00:00Z", { seriesId: "s" })} />);
  await screen.findByText(/5 of 5 places taken/);
  expect(box()).toBeChecked();
  expect(box()).toBeEnabled();
});

it("says why it was refused and stays as it was", async () => {
  (setOnHomepage as jest.Mock).mockRejectedValue(new Error('{"message":"Take one off first."}'));
  render(<HomepageCheckbox event={event} />);
  await screen.findByText(/0 of 5/);
  await userEvent.click(box());
  expect(await screen.findByRole("alert")).toHaveTextContent("Take one off first.");
  expect(box()).not.toBeChecked();
});
