package com.campusvibe.event;

import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.s3.S3Service;
import com.campusvibe.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

/**
 * Events a club has not put up yet. They live apart from events (ADR-038), so
 * nothing public can show one.
 */
@Service
public class EventDraftService {

    /** Far more than a club needs, and enough to stop a script. */
    static final int MAX_DRAFTS = 100;

    private final EventDraftRepository drafts;
    private final EventService eventService;
    private final NewEvents newEvents;
    private final S3Service s3Service;
    private final MediaBucket mediaBucket;

    public EventDraftService(EventDraftRepository drafts, EventService eventService, NewEvents newEvents,
                             S3Service s3Service, MediaBucket mediaBucket) {
        this.drafts = drafts;
        this.eventService = eventService;
        this.newEvents = newEvents;
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
    }

    /** The first of the events it became, and the draft's own photos, which nothing uses now. */
    public record Published(EventDTO event, List<String> unusedKeys) {}

    @Transactional(readOnly = true)
    public List<EventDraftDTO> listByClub(String clubId) {
        return drafts.findByClub(clubId);
    }

    @Transactional(readOnly = true)
    public EventDraftDTO get(long id) {
        return drafts.find(id).orElseThrow(() -> noDraft(id));
    }

    @Transactional
    public EventDraftDTO create(String clubId, EventDraftFields fields) {
        if (drafts.count(clubId) >= MAX_DRAFTS) {
            throw new RequestValidationException("A club can have up to %d drafts".formatted(MAX_DRAFTS));
        }
        return get(drafts.insert(clubId, fields));
    }

    @Transactional
    public EventDraftDTO update(long id, EventDraftFields fields) {
        lock(id);
        drafts.update(id, fields);
        return get(id);
    }

    /** @return the keys of its photos, for the caller to delete once this commits */
    @Transactional
    public List<String> delete(long id) {
        lock(id);
        List<String> keys = drafts.images(id);
        drafts.delete(id);
        return keys;
    }

    /**
     * Puts the event up, on every date it repeats, and removes the draft.
     *
     * <p>Its photos are copied under the event's own prefix, because an event may
     * only ever delete objects that are its own.
     */
    @Transactional
    public Published publish(long id, User actor) {
        lock(id);
        EventDraftDTO draft = get(id);
        EventCreateRequest request = draft.fields().toRequest(draft.clubId());
        EventDTO event = eventService.createRepeating(newEvents.from(request), draft.clubId(), actor,
                request.repeats(), request.repeatUntil());

        List<String> draftKeys = drafts.images(id);
        List<String> eventKeys = new ArrayList<>();
        for (String key : draftKeys) {
            byte[] photo = s3Service.getObject(mediaBucket.name(), key);
            String copy = MediaKeys.eventImage(event.id(), photo);
            s3Service.putObject(mediaBucket.name(), copy, photo);
            eventKeys.add(copy);
        }
        if (!eventKeys.isEmpty()) eventService.addImages(event.id(), eventKeys, true);
        drafts.delete(id);
        return new Published(eventService.get(event.id()), draftKeys);
    }

    // ---------------------------------------------------------------- photos

    @Transactional(readOnly = true)
    public String imageKey(long id, int index) {
        return at(drafts.images(id), id, index);
    }

    @Transactional
    public EventDraftDTO addImages(long id, List<String> keys) {
        lock(id);
        List<String> images = new ArrayList<>(drafts.images(id));
        images.addAll(keys);
        if (images.size() > EventService.MAX_EVENT_IMAGES) {
            throw new RequestValidationException(
                    "An event can have up to %d photos".formatted(EventService.MAX_EVENT_IMAGES));
        }
        drafts.replaceImages(id, images);
        return get(id);
    }

    /** @return the removed photo's key, for the caller to delete once this commits */
    @Transactional
    public String removeImage(long id, int index) {
        lock(id);
        List<String> images = new ArrayList<>(drafts.images(id));
        String removed = at(images, id, index);
        images.remove(index);
        drafts.replaceImages(id, images);
        return removed;
    }

    /** The first photo is the banner, as on an event. */
    @Transactional
    public EventDraftDTO makeBanner(long id, int index) {
        lock(id);
        List<String> images = new ArrayList<>(drafts.images(id));
        at(images, id, index);
        images.add(0, images.remove(index));
        drafts.replaceImages(id, images);
        return get(id);
    }

    private static String at(List<String> images, long id, int index) {
        if (index < 0 || index >= images.size()) {
            throw new ResourceNotFoundException("Draft [%d] has no image at position %d".formatted(id, index));
        }
        return images.get(index);
    }

    private void lock(long id) {
        if (!drafts.lock(id)) throw noDraft(id);
    }

    private static ResourceNotFoundException noDraft(long id) {
        return new ResourceNotFoundException("Draft with id [%d] not found".formatted(id));
    }
}
