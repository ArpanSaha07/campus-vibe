package com.campusvibe.event;

import java.time.Instant;
import java.util.List;

/** An event a club is still working on. For its team only. */
public record EventDraftDTO(
        Long id,
        // Null for an import nobody has matched to a club yet. Only platform admins see those.
        String clubId,
        EventDraftFields fields,
        // Fetched one at a time, by position, with the caller's token.
        int imageCount,
        Instant updatedAt,
        // The Instagram account it was read from, without @, and the post. Null for a draft a person started.
        String importedFrom,
        String sourceUrl,
        // What to check before it goes up, in words. Empty for a draft a person started.
        List<String> reviewReasons
) {}
