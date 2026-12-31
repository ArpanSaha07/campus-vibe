import { existsSync } from "node:fs";
import { join } from "node:path";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { linkPreview } from "@/app/lib/link-preview";

const logo = [expect.objectContaining({ url: "/link-preview.png" })];

it("shows the logo for a page without a photo", () => {
  expect(linkPreview().images).toEqual(logo);
  expect(linkPreview("").images).toEqual(logo);
  expect(linkPreview(FALLBACK_EVENT_IMAGE).images).toEqual(logo);
  expect(existsSync(join(process.cwd(), "public/link-preview.png"))).toBe(true);
});

it("shows a page's own photo when it has one", () => {
  expect(linkPreview("/media/events/6/images/0/abc").images).toEqual([
    { url: "/media/events/6/images/0/abc" },
  ]);
});
