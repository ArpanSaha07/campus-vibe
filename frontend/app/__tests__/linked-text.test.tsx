import { render, screen } from "@testing-library/react";
import EventDetails from "@/app/components/event-page/EventDetails";
import GoodToKnow from "@/app/components/event-page/GoodToKnow";
import { splitLinks } from "@/app/lib/links";

const linksIn = (text: string) =>
  splitLinks(text).flatMap((part) => (part.href ? [[part.text, part.href]] : []));

describe("splitLinks", () => {
  it.each([
    ["Go to https://a.com/x?b=1&c=2#d now", "https://a.com/x?b=1&c=2#d", "https://a.com/x?b=1&c=2#d"],
    ["See www.ssmu.ca.", "www.ssmu.ca", "https://www.ssmu.ca/"],
    ["Sign up: forms.gle/AbC1, soon", "forms.gle/AbC1", "https://forms.gle/AbC1"],
    ["(more on mcgill.ca/events)", "mcgill.ca/events", "https://mcgill.ca/events"],
    ["https://en.wikipedia.org/wiki/Disco_(music)!", "https://en.wikipedia.org/wiki/Disco_(music)", "https://en.wikipedia.org/wiki/Disco_(music)"],
    ["[Tickets](https://a.com/t)", "https://a.com/t", "https://a.com/t"],
  ])("finds the link in %s", (text, shown, href) => {
    expect(linksIn(text)).toEqual([[shown, href]]);
  });

  it.each([
    "Write to first.last@mcgill.ca or mcgill.ca@example.org",
    "Doors at 7.30, learn Node.js/React, come.Me too, e.g. this",
    "javascript:alert(1) data:text/html,hi ftp://a.b/c",
    "https:// and www. alone",
    "Go to https://www.mcgill.ca@evil.example/login or www.mcgill.ca:x@evil.example",
    "Go to https://:x@evil.example",
  ])("leaves plain text alone: %s", (text) => {
    expect(linksIn(text)).toEqual([]);
  });

  it("keeps every character, line breaks included", () => {
    const text = "One https://a.com.\n\nTwo www.b.ca, three!\n";
    expect(splitLinks(text).map((part) => part.text).join("")).toBe(text);
    expect(splitLinks("")).toEqual([]);
  });
});

describe("links on the event page", () => {
  it("opens a link in the details in a new tab", () => {
    render(<EventDetails text="Register at https://a.com/r." />);
    const link = screen.getByRole("link", { name: "https://a.com/r" });
    expect(link).toHaveAttribute("href", "https://a.com/r");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("opens a link in a note in a new tab", () => {
    render(<GoodToKnow notes={[{ title: "Waiver", text: "Sign www.a.com/w first" }]} />);
    expect(screen.getByRole("link", { name: "www.a.com/w" })).toHaveAttribute("target", "_blank");
  });
});
