import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import PlaceField from "@/app/components/event-form/PlaceField";
import { suggestPlaces } from "@/app/lib/places";

jest.mock("@/app/lib/places", () => ({ suggestPlaces: jest.fn() }));
const suggest = suggestPlaces as jest.Mock;

const TROTTIER = { placeId: "t1", name: "Trottier Building", address: "Rue University, Montréal" };
const BELL = { placeId: "b1", name: "Bell Centre", address: "" };
const onPick = jest.fn();

function Field({ clubId = "chess" }: { clubId?: string }) {
  const [value, setValue] = useState("");
  return (
    <PlaceField
      id="place"
      value={value}
      clubId={clubId}
      onType={setValue}
      onPick={(place) => {
        onPick(place);
        setValue(place.name);
      }}
      disabled={false}
      invalid={false}
    />
  );
}

const input = () => screen.getByRole("combobox");
const wait = () => act(async () => void (await jest.advanceTimersByTimeAsync(300)));
const type = (value: string) => fireEvent.change(input(), { target: { value } });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  suggest.mockResolvedValue([TROTTIER, BELL]);
});
afterEach(() => jest.useRealTimers());

it("asks once typing pauses, names Google, and hands over the place that is pressed", async () => {
  render(<Field />);
  type("tro");
  type("trott");
  await wait();
  expect(suggest).toHaveBeenCalledTimes(1);
  expect(suggest).toHaveBeenCalledWith("trott", "chess");
  expect(screen.getByText("Google Maps")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("option", { name: /Trottier/ }));
  expect(onPick).toHaveBeenCalledWith(TROTTIER);
  await wait();
  // The name it filled in is not looked up again.
  expect(suggest).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("works from the keyboard", async () => {
  render(<Field />);
  type("bell");
  await wait();
  fireEvent.keyDown(input(), { key: "ArrowUp" });
  expect(screen.getByRole("option", { name: "Bell Centre" })).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(input(), { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();

  type("bell c");
  await wait();
  fireEvent.keyDown(input(), { key: "ArrowDown" });
  fireEvent.keyDown(input(), { key: "Enter" });
  expect(onPick).toHaveBeenCalledWith(TROTTIER);
});

it("stays a plain field for short text, without a club, and when Google fails", async () => {
  const { unmount } = render(<Field clubId="" />);
  type("trottier");
  await wait();
  unmount();
  render(<Field />);
  type("tr");
  await wait();
  expect(suggest).not.toHaveBeenCalled();

  suggest.mockRejectedValue(new Error("down"));
  type("room 101");
  await wait();
  expect(suggest).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(input()).toHaveValue("room 101");
});
