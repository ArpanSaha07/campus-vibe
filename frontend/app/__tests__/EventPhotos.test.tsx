import { render, screen } from "@testing-library/react";
import EventPagePreview from "@/app/components/event-form/EventPagePreview";
import EventPhotos from "@/app/components/event-page/EventPhotos";
import { makeEvent } from "@/app/test-utils/fixtures";

const ten = Array.from({ length: 10 }, (_, i) => `/media/events/1/images/${i}/v${i}`);

it("shows all nine photos after the banner", () => {
  render(<EventPhotos images={ten} title="Frost" />);
  const shown = screen.getAllByRole("img").map((img) => decodeURIComponent(img.getAttribute("src")!));
  expect(shown).toHaveLength(9);
  ten.slice(1).forEach((src, i) => expect(shown[i]).toContain(src));
});

it("shows no section when the banner is the only photo", () => {
  const { container } = render(<EventPhotos images={ten.slice(0, 1)} title="Frost" />);
  expect(container).toBeEmptyDOMElement();
});

it("shows them in the form's preview too", () => {
  render(
    <EventPagePreview
      event={makeEvent(1, "2099-01-10T23:00:00Z", { images: ten.slice(0, 3) })}
      tags={[]}
      onClose={() => {}}
    />,
  );
  expect(screen.getByRole("heading", { name: "Photos" })).toBeInTheDocument();
  expect(screen.getAllByAltText(/ photo \d+$/)).toHaveLength(2);
});
