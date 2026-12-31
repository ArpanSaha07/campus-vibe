package com.campusvibe.instagram;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.club.Club;
import com.campusvibe.event.Event;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/** Events imported before 2026-12-29 lose their closing credit line, and only those. */
class InstagramCreditLineBackfillIT extends AbstractIntegrationTest {

    private static final String CREDITED = "A hackathon.\n\n• Hosted by The Factory\n\nFrom @mcgillhacks's Instagram story.";

    @Autowired
    private InstagramCreditLineBackfill backfill;

    private Long event(Club club, String description, String sourceUrl) {
        Event e = new Event();
        e.setTitle("The Forge");
        e.setDescription(description);
        e.setSourceUrl(sourceUrl);
        e.setOrganizer(club);
        e.setDateTime(Instant.parse("2027-01-29T05:00:00Z"));
        e.setEndTime(Instant.parse("2027-02-01T04:59:00Z"));
        return eventRepository.save(com.campusvibe.event.EventFixtures.withSlug(e)).getId();
    }

    private String description(Long id) {
        return eventRepository.findById(id).orElseThrow().getDescription();
    }

    @Test
    void cleansImportedEventsOnceAndLeavesTheRest() {
        Club club = createClub("the-factory", "The Factory");
        Long imported = event(club, CREDITED, "https://www.instagram.com/mcgillhacks/");
        Long onlyTheLine = event(club, "From @a.b's Instagram post.", "https://www.instagram.com/p/x/");
        Long typedByAClub = event(club, CREDITED, null);

        backfill.run(null);
        backfill.run(null);

        assertThat(description(imported)).isEqualTo("A hackathon.\n\n• Hosted by The Factory");
        assertThat(description(onlyTheLine)).isNull();
        assertThat(description(typedByAClub)).isEqualTo(CREDITED);
        assertThat(eventRepository.findIdsNamingAnInstagramAccount()).isEmpty();
    }
}
