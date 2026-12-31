/** Public page links use the stored slug; ids remain for API mutations and media. */
export function eventPath(event: { slug: string; eventId: string }): string {
  // During rollout a five-minute public cache can still hold a pre-slug DTO.
  // Its old URL remains valid and redirects after an uncached lookup.
  return `/events/${encodeURIComponent(event.slug || event.eventId)}`;
}
