import type { Metadata } from "next";
import { FALLBACK_EVENT_IMAGE } from "./adapters";

/** Where the site is published. A crawler needs whole addresses, never paths. */
export const SITE_URL = "https://www.campusvibe-mcgill.com";

const LOGO_IMAGE = {
  url: "/link-preview.png",
  width: 1200,
  height: 630,
  alt: "CampusVibe",
};

/**
 * What a chat app or a social site shows when a link to the site is shared.
 *
 * Without an image named here, each app picks one from the page by itself, and
 * the home page offered it a club's event poster (BUG-079). A page with its own
 * photo passes it; every other page shows the logo.
 *
 * Next replaces a parent's `openGraph` whole rather than merging it, so a page
 * that sets one must come through here. The title and description are left out
 * because Next fills them in from the page's own.
 */
export function linkPreview(photo?: string): NonNullable<Metadata["openGraph"]> {
  const ownPhoto = photo && photo !== FALLBACK_EVENT_IMAGE;
  return {
    type: "website",
    siteName: "CampusVibe",
    images: [ownPhoto ? { url: photo } : LOGO_IMAGE],
  };
}
