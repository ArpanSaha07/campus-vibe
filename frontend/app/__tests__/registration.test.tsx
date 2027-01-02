import { act, render, screen } from "@testing-library/react";
import RegistrationPanel from "@/app/components/event/RegistrationPanel";
import { registrationNote, registrationOf } from "@/app/lib/registration";
import { makeEvent } from "@/app/test-utils/fixtures";

const OPENS = "2027-01-15T17:00:00Z";
const CLOSES = "2027-01-21T04:59:00Z";
const party = makeEvent(7, "2027-01-24T01:00:00Z", {
  registrationOpensAt: OPENS,
  registrationClosesAt: CLOSES,
});
const at = (iso: string) => new Date(iso);

describe("registration dates", () => {
  it("make an event not open, open, then closed, each from that very moment", () => {
    expect(registrationOf(party, at("2027-01-15T16:59:59Z"))).toBe("upcoming");
    expect(registrationOf(party, at(OPENS))).toBe("open");
    expect(registrationOf(party, at(CLOSES))).toBe("closed");
    expect(registrationOf(makeEvent(8, "2027-01-24T01:00:00Z"), at(OPENS))).toBe("open");
  });

  it("put a line on a card only when there is something to hurry for", () => {
    expect(registrationNote(party, at("2027-01-12T12:00:00Z"))).toBe("Registration opens Fri Jan 15, 12 PM");
    expect(registrationNote(party, at("2027-01-16T12:00:00Z"))).toBeNull();
    expect(registrationNote(party, at("2027-01-20T12:00:00Z"))).toBe("Registration closes Wed Jan 20, 11:59 PM");
    expect(registrationNote(party, at("2027-01-22T12:00:00Z"))).toBeNull();
    const paid = { ...party, price: "$15", ticketUrl: "https://showpass.com/x" };
    expect(registrationNote(paid, at("2027-01-12T12:00:00Z"))).toBe("Tickets on sale Fri Jan 15, 12 PM");
  });

  it("open by themselves on a page left open", () => {
    jest.useFakeTimers({ now: at("2027-01-15T16:00:00Z") });
    render(<RegistrationPanel event={party} />);
    expect(screen.getByText("Registration opens Fri Jan 15, 12 PM")).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(3_600_000);
    });
    expect(screen.getByText("Registration is open")).toBeInTheDocument();
    expect(screen.getByText("Until Wed Jan 20, 11:59 PM")).toBeInTheDocument();
    jest.useRealTimers();
  });

  it("show nothing for an event without them", () => {
    const { container } = render(<RegistrationPanel event={makeEvent(8, "2099-01-24T01:00:00Z")} />);
    expect(container).toBeEmptyDOMElement();
  });
});
