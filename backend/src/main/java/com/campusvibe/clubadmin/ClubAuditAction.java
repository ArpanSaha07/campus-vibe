package com.campusvibe.clubadmin;

/**
 * What happened, as recorded in {@code club_audit_logs.action}.
 *
 * <p>Stored as text, so this enum and the rows already written change together:
 * renaming a constant orphans every historical entry that used the old name, and
 * an audit log whose old entries no longer decode is not an audit log. Add
 * values freely; rename them never.
 *
 * <p>Covers who runs the club, what changed on its page, and its events.
 */
public enum ClubAuditAction {

    /** The club was created -- by a platform admin directly, or by approving a proposal. */
    CLUB_CREATED,
    /**
     * A platform admin deleted the club and its events.
     *
     * <p>Also a boundary: a new club may take the same address, and its activity
     * log starts after the last of these ({@link ClubAuditService#page}).
     */
    CLUB_DELETED,
    /**
     * The club's first owner was installed.
     *
     * <p>Separate from {@link #CLUB_CREATED} because the two are not always the
     * same person: a proposal is created by the approving admin and owned by the
     * requester. It is also the first entry on the eight seeded clubs, which
     * were created before anyone owned them.
     */
    CLUB_OWNER_INSTALLED,
    /** The club arrived by an ordinary user proposing it, and an admin approving. */
    CLUB_PROPOSAL_APPROVED,
    /**
     * A platform admin set or changed the club's official email address.
     *
     * <p>Recorded because it is the club's recovery channel: whoever holds that
     * address can be sent security notices and, once §15 exists, recover the
     * club. A change of it is exactly the event an owner should be able to see.
     */
    CLUB_OFFICIAL_EMAIL_SET,

    /** Words on the club page changed. {@code changed} lists which, comma separated. */
    CLUB_UPDATED,
    CLUB_LOGO_CHANGED,
    /** {@code count} photos were added to the club page. */
    CLUB_PHOTOS_ADDED,
    CLUB_PHOTO_REMOVED,

    /** An event was put up by a person. {@code title} is its title then, on all four. */
    EVENT_CREATED,
    /** The Instagram import put one up, so nobody is named. */
    EVENT_IMPORTED,
    EVENT_UPDATED,
    EVENT_DELETED,

    /** An address was invited to help administer the club. */
    CLUB_ADMIN_INVITED,
    /** An invitation was accepted, and authority actually began. */
    CLUB_ADMIN_ADDED,
    /** The invitee said no. */
    CLUB_ADMIN_DECLINED,
    /** An administrator was removed, or an unanswered invitation was cancelled. */
    CLUB_ADMIN_REMOVED,

    /** The owner offered the club to one of its admins. */
    OWNERSHIP_TRANSFER_REQUESTED,
    /** The successor accepted, and the club changed hands. */
    OWNERSHIP_TRANSFER_COMPLETED,
    /** The successor said no. */
    OWNERSHIP_TRANSFER_DECLINED,
    /** Withdrawn by the owner, or voided because the successor left the club. */
    OWNERSHIP_TRANSFER_CANCELLED
}
