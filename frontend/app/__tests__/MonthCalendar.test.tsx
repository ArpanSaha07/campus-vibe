import { render, screen } from "@testing-library/react";
import MonthCalendar from "@/app/components/ui/MonthCalendar";

it("opens where there is a day to pick, not on an earlier month with no way on", () => {
  render(
    <MonthCalendar value={null} onSelect={jest.fn()} min={new Date(2027, 2, 5)} today={new Date(2026, 11, 31)} />,
  );
  expect(screen.getByText("March 2027")).toBeInTheDocument();
});
