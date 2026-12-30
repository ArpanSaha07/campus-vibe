package com.campusvibe.s3;

import com.campusvibe.common.Logs;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Deletes objects no row points at any more. Call it after the commit. A failure
 * is logged and not thrown: the change it follows has already happened, and a
 * leftover object in a private bucket is harmless.
 */
@Component
public class MediaCleanup {

    private static final Logger log = LoggerFactory.getLogger(MediaCleanup.class);

    private final S3Service s3Service;
    private final MediaBucket mediaBucket;

    public MediaCleanup(S3Service s3Service, MediaBucket mediaBucket) {
        this.s3Service = s3Service;
        this.mediaBucket = mediaBucket;
    }

    public void delete(List<String> keys) {
        for (String key : keys) {
            try {
                s3Service.deleteObject(mediaBucket.name(), key);
            } catch (RuntimeException e) {
                log.warn("Could not delete {}; the object is orphaned", Logs.safe(key), e);
            }
        }
    }
}
