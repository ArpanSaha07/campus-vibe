package com.campusvibe.event;

/** Direct repository fixtures bypass the creation service on purpose. */
public final class EventFixtures {
    private EventFixtures() { }

    public static Event withSlug(Event event) {
        if (event.getSlug() == null) event.setSlug(new EventSlugGenerator().generate(event.getTitle()));
        return event;
    }
}
