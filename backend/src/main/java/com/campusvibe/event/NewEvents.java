package com.campusvibe.event;

import com.campusvibe.taxonomy.TaxonomyService;
import org.springframework.stereotype.Component;

/** Turns what a club filled in into an event, for a new one and for a published draft. */
@Component
public class NewEvents {

    /**
     * Per axis, not combined. An event may carry eight topics and eight
     * formats; in practice it carries two or three of each, and the cap is here
     * to stop anything that is not the form from tagging an event with the
     * whole vocabulary and matching every student.
     */
    static final int MAX_EVENT_TAGS = 8;

    private final TaxonomyService taxonomyService;

    public NewEvents(TaxonomyService taxonomyService) {
        this.taxonomyService = taxonomyService;
    }

    /**
     * Tags are validated against the two vocabularies before anything is
     * written, so a bad slug is a 400 naming it rather than a foreign-key
     * violation surfacing as a 500.
     */
    Event from(EventCreateRequest request) {
        Event event = new Event();
        event.setTitle(request.title());
        event.setDescription(request.description());
        event.setDateTime(request.dateTime());
        event.setEndTime(request.endTime());
        event.setLocation(request.location());
        event.setPrice(request.price());
        event.setCapacity(request.capacity());
        request.extras().applyTo(event);
        event.setRegistration(request.registration());
        event.getTopicSlugs().addAll(
                taxonomyService.requireKnownInterests(request.topics(), MAX_EVENT_TAGS, "topic"));
        event.getFormatSlugs().addAll(
                taxonomyService.requireKnownEventFormats(request.formats(), MAX_EVENT_TAGS, "format"));
        return event;
    }
}
