package com.campusvibe.event;

import java.time.Instant;

/**
 * Where an imported event was read.
 *
 * @param handle         the Instagram account, without @
 * @param url            the permanent link
 * @param storyUrl       a story's own link, which works until {@code storyExpiresAt}
 */
public record EventSource(String handle, String url, String storyUrl, Instant storyExpiresAt) {

    /** The story while it is still up, otherwise the permanent link. */
    public String currentUrl() {
        boolean live = storyUrl != null && storyExpiresAt != null && Instant.now().isBefore(storyExpiresAt);
        return live ? storyUrl : url;
    }

    public void applyTo(Event event) {
        event.setSourceUrl(url);
        event.setSourceStoryUrl(storyUrl);
        event.setSourceStoryExpiresAt(storyExpiresAt);
    }
}
