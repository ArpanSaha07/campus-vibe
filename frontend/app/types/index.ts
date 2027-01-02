import type { ReactNode } from "react"

// Data Types
export type EventInstance = {
  eventId: string;
  slug: string;
  title: string;
  details: string;
  dateTime: Date;
  /** Always after dateTime, at most 14 days later. Still attendable until then. */
  endTime: Date;
  createdAt: Date;
  location: { 
    name: string,
    /** Empty when the club gave none, or put it in `name` after a comma. */
    room?: string,
    address: string,
    /** The place on Google Maps, or empty when Google could only guess. */
    mapUrl: string,
    /** How to find it. */
    locationDetails?: string
  };
  price: string;
  organizer: Club["clubId"];
  /**
   * The organizing club's display name, carried alongside its id so a card can
   * name the club without fetching it. Before this the name was derived by
   * title-casing the slug against mock data, which was right for the seeded
   * clubs only by coincidence.
   */
  organizerName: string;
  followers: number;
  images: string[];
  promoted: boolean;
  capacity: number;
  registered: number;
  /** interest_catalogue slugs. Labels come from `GET /api/v1/interests`. */
  topics: string[];
  /** event_formats slugs. Labels come from `GET /api/v1/event-formats`. */
  formats: string[];
  /**
   * Set when the event was imported from Instagram: the post, the story while
   * it is up, or the club's profile. Only decides how the poster is framed: the
   * link itself is never shown.
   */
  sourceUrl?: string | null;
  /** Good to know, up to four, in the club's order. */
  goodToKnow?: EventNote[];
  /** Where people buy a ticket, or register when it is free, on the club's own page. */
  ticketUrl?: string | null;
  /** When people can register or buy a ticket. Null for from the start. */
  registrationOpensAt?: Date | null;
  /** Null for until the event is over. */
  registrationClosesAt?: Date | null;
  /** The same on every date of a repeating event. */
  seriesId?: string | null;
  repeats?: Repeat | null;
};

/** One plain fact about an event, such as `Bilingual`. */
export type EventNote = { title: string; text: string };

// How the signed-in user relates to an event on the My events page.
//
// The two are independent, not one status: a bookmark and a commitment are
// different promises, and an event can be both. Mirrors the backend's
// com.campusvibe.user.MyEventDTO.
export type MyEvent = {
  event: EventInstance;
  going: boolean;
  saved: boolean;
  /** When the start last moved, if it did after this person saved or joined. */
  timeChangedAt?: Date | null;
  /** The same for the place. */
  placeChangedAt?: Date | null;
  /** Asked for an email when registration opens. */
  reminder?: boolean;
  registrationOpensChangedAt?: Date | null;
};

/** How one event of a club is doing. Only the club's team can read it. */
export interface ApiEventCounts {
  eventId: number;
  slug: string;
  title: string;
  dateTime: string;
  endTime: string;
  going: number;
  saved: number;
  /** How many of `going` joined in the last seven days. */
  newGoing: number;
  /** How many asked to be told when registration opens. Absent before V66. */
  reminders: number;
}

export type EventCounts = Omit<ApiEventCounts, "eventId" | "dateTime" | "endTime"> & {
  eventId: string;
  dateTime: Date;
  endTime: Date;
};

/** Who is going to one event. Names only, and nobody who only saved it. */
export interface EventParticipants {
  going: number;
  saved: number;
  names: string[];
}

/** Which badge a card shows. "going" wins when both are true. */
export type MyEventStatus = "going" | "saved";

export type MyEventsTab = "going" | "saved" | "past";

export type Club = {
    clubId: string;
    name: string;
    description: string;
    followers: number;
    logo: string;
    socialLinks: {
      email: string;
      website?: string;
      facebook?: string;
      instagram?: string;
      linkedin?: string;
      linktree?: string;
    },
    featured: boolean;
    images: string[];
    createdAt: Date;
    /** club_categories slug, or null while nobody has classified this club. */
    category: string | null;
    /**
     * interest_catalogue slugs — the same vocabulary students pick their own
     * interests from, which is what makes `clubs matching your interests` a
     * direct join rather than a mapping. This is the axis that finds a
     * departmental society for somebody searching for tech; the thirteen
     * categories above are far too coarse to.
     */
    interests: string[];
};

// AI planner (see docs/specs/2026-09-16-planner-chat-ui.md and
// 2026-09-16-planner-backend.md). The Api* shapes mirror the Planner*DTO
// records in com.campusvibe.ai.feature.planner and are contracted in
// contracts/api-dto-fields.json.

export type PlannerPickKind = "event" | "club";

/** One recommended item. `reason` continues a sentence that starts with its name. */
export interface ApiPlannerPick {
  kind: PlannerPickKind;
  /** An event id as a string, or a club slug. */
  id: string;
  reason: string;
}

export interface ApiPlannerUsage {
  used: number;
  limit: number;
  /** ISO-8601 instant of the next midnight in America/Toronto. */
  resetsAt: string;
}

export interface ApiPlannerConversationSummary {
  id: string;
  title: string;
  lastActiveAt: string;
}

export interface ApiPlannerConversationList {
  conversations: ApiPlannerConversationSummary[];
  usage: ApiPlannerUsage;
}

export interface ApiPlannerCreatedConversation {
  conversation: ApiPlannerConversationSummary;
  /** The least recently active chat, deleted to stay within the cap. */
  evictedId: string | null;
}

export type PlannerActionType =
  | "follow"
  | "unfollow"
  | "rsvp"
  | "cancel_rsvp"
  | "save"
  | "unsave"
  | "calendar";

/**
 * What the agent did to the account in a turn (ADR-023). `outcome` is what
 * actually happened: `done` changed the account, `offered` is a calendar link
 * for the student to click, the rest changed nothing.
 */
export type PlannerActionOutcome = "done" | "unchanged" | "offered" | "ended" | "full" | "not_open" | "registration_closed" | "needs_ticket" | "needs_registration" | "not_found" | "not_allowed";

export interface ApiPlannerAction {
  type: PlannerActionType;
  targetKind: PlannerPickKind;
  /** An event id as a string, or a club slug. */
  id: string;
  name: string;
  outcome: PlannerActionOutcome;
  /** The event, read now, for an offered calendar link; null otherwise or once it has ended. */
  event: ApiEvent | null;
}

export interface ApiPlannerMessage {
  id: string;
  role: "user" | "assistant";
  /** The user's text, or the assistant's intro. */
  content: string;
  status: "complete" | "failed";
  picks: ApiPlannerPick[];
  /** Hydrated fresh on every read; a deleted or ended item is simply absent. */
  events: ApiEvent[];
  clubs: ApiClub[];
  /** Empty on a user message. */
  actions: ApiPlannerAction[];
  createdAt: string;
}

export interface ApiPlannerConversation extends ApiPlannerConversationSummary {
  messages: ApiPlannerMessage[];
}

/** The `done` frame that closes a streamed reply. */
export interface ApiPlannerReplyDone {
  messageId: string;
  picks: ApiPlannerPick[];
  events: ApiEvent[];
  clubs: ApiClub[];
  actions: ApiPlannerAction[];
  usage: ApiPlannerUsage;
  conversation: ApiPlannerConversationSummary;
}

export type PlannerPick =
  | { kind: "event"; reason: string; event: EventInstance }
  | { kind: "club"; reason: string; club: Club };

export interface PlannerAction {
  type: PlannerActionType;
  targetKind: PlannerPickKind;
  id: string;
  name: string;
  outcome: PlannerActionOutcome;
  /** Present only for an offered calendar link whose event has not ended. */
  event?: EventInstance;
}

export interface PlannerMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** `streaming` and `stopped` exist only in the browser; the server stores the other two. */
  status: "complete" | "failed" | "streaming" | "stopped";
  /** Hydrated and all of one kind, so an answer never has more than one card row. */
  picks: PlannerPick[];
  /** What the agent did in this turn; empty for most answers. */
  actions: PlannerAction[];
  /** While streaming: what the agent is doing before any text arrives. */
  activity?: string;
  /** Why a failed reply failed, in words for the user. */
  error?: string;
}

export interface PlannerConversationSummary {
  id: string;
  title: string;
  lastActiveAt: Date;
}

export interface PlannerUsage {
  used: number;
  limit: number;
  resetsAt: Date;
}

// Platform-wide roles, mirroring com.campusvibe.user.RoleName. These describe
// the account and travel in the JWT.
//
// ROLE_CLUB_ADMIN is deliberately absent. Managing a club is a relationship
// with that club, not an attribute of the account — see ClubRole below and
// docs/architecture/club_admin_governance.md.
export enum Role {
  USER = "ROLE_USER",
  ADMIN = "ROLE_ADMIN",
}

/**
 * Authority over one specific club, mirroring com.campusvibe.clubadmin.ClubRole.
 *
 * Never infer this from `User.roles` — it is not there. It comes from
 * `getManagedClubs()`, and the backend re-checks it on every request regardless
 * of what the UI decided to show.
 */
export type ClubRole = "CLUB_OWNER" | "CLUB_ADMIN";

/** Mirrors com.campusvibe.clubadmin.AssignmentStatus. Only ACTIVE grants anything. */
export type AssignmentStatus = "PENDING" | "ACTIVE" | "REVOKED" | "EXPIRED";

export interface User {
  id: number;
  name: string;
  email: string;
  roles: Role[];
  createdAt: string; // ISO-8601 instant from the backend
  /** Whether the address has been confirmed. Display only — the backend decides
   *  what an unverified account may do. */
  emailVerified: boolean;
  /** How the account signs in. Mirrors the backend `AuthProvider` enum. */
  authProvider: "LOCAL" | "GOOGLE";
}

/**
 * The part of a profile the user writes about themselves, as opposed to the
 * account facts in `User`.
 *
 * Deliberately NOT fields on `User`. That interface is pinned to the backend's
 * UserDTO by contracts/api-dto-fields.json, and the contract test keys on
 * `Record<keyof User, true>` — so adding `bio` there fails type-check until the
 * backend serialises it too, which is exactly the guard working as intended.
 *
 * Mirrors the backend's UserProfileDTO and is pinned by
 * contracts/api-dto-fields.json. Every field is nullable or empty because every
 * one of them is optional to the user.
 */
export interface UserProfile {
  /** Free text, the user's own words. Newlines are preserved when shown. */
  bio: string | null;
  /** e.g. "Faculty of Engineering". */
  faculty: string | null;
  /** e.g. "BSc Computer Science". */
  degree: string | null;
  /** Subjects being studied. Empty rather than null when none are chosen. */
  subjects: string[];
  /** See `ProfileSocialLinks`. Always present; each link null until added. */
  socialLinks: ProfileSocialLinks;
  /**
   * Catalogue **slugs**, not labels — the labels come from `GET
   * /api/v1/interests` so that renaming one does not move anyone's choices.
   * Empty, never null.
   */
  interests: string[];
  /**
   * Whether each optional block appears on the profile as other people see it.
   *
   * Separate from the values themselves, so turning a block off hides it
   * without destroying what is behind it — someone who hides their interests
   * for a term and turns them back on has not had to pick them again.
   *
   * These govern the public view, which does not exist yet: /profile shows you
   * your own page, and you always see all of your own.
   */
  showInterests: boolean;
  showSocialLinks: boolean;
}

/**
 * Where else to find this person.
 *
 * A named interface rather than an inline object type on `UserProfile`, because
 * the API contract records a nested object as a single field name — so these
 * three are pinned only by having a `ProfileSocialLinksDTO` entry of their own,
 * and `Record<keyof T, true>` in the contract test needs a name to key on.
 *
 * Each is null until the user adds it, so the object itself is always present:
 * a caller reading one link never has to check two levels.
 *
 * The backend stores only http(s) URLs and refuses anything else on write. Run
 * every one through `normaliseWebLink` anyway before it reaches an href —
 * a row written before that rule existed would still render.
 */
export interface ProfileSocialLinks {
  instagram: string | null;
  facebook: string | null;
  linkedin: string | null;
}

/** What email CampusVibe may send. Mirrors the backend's NotificationPreferencesDTO. */
export interface NotificationPreferences {
  eventReminders: boolean;
  clubAnnouncements: boolean;
  weeklyDigest: boolean;
  newFollowerEvents: boolean;
  productNews: boolean;
  /** A new time or place, for an event you saved or are going to. */
  eventChanges: boolean;
  /** About the events of a club you help run. */
  clubTeamUpdates: boolean;
  teamUpdateFrequency: TeamUpdateFrequency;
  /** When registration opens, for an event you asked about. */
  registrationReminders: boolean;
}

/** The emails a day and two hours before an event always come; this adds to them. */
export type TeamUpdateFrequency = "BEFORE_EVENTS" | "WEEKLY" | "DAILY";

/**
 * One entry of the interest vocabulary, from `GET /api/v1/interests`.
 *
 * The catalogue lives in the database (V20) rather than in the frontend, so
 * that the slugs a profile stores and the labels a picker shows cannot drift
 * apart. `sortOrder` is deliberately not on the wire — the endpoint returns the
 * list already in order.
 */
export interface Interest {
  slug: string;
  label: string;
  /**
   * The group this hangs under, or **null when this row is itself a group**.
   *
   * The endpoint returns both levels in one list: twelve groups with a null
   * parent, and the interests beneath them. A picker renders headings from the
   * former and pills from the latter, and an event may be tagged with either —
   * which is why the groups are rows rather than a string column.
   */
  parentSlug: string | null;
}

/** One of the thirteen kinds of organisation, from `GET /api/v1/club-categories`. */
export interface ClubCategory {
  slug: string;
  label: string;
}

/**
 * One of the twenty-two event shapes, from `GET /api/v1/event-formats`.
 *
 * `groupLabel` is plain text where `Interest` carries a `parentSlug`, and the
 * asymmetry is deliberate: an interest group is a row something can be tagged
 * with, while a format group is only ever a heading.
 */
export interface EventFormat {
  slug: string;
  label: string;
  groupLabel: string;
}

export interface AuthResponse {
  token: string;
  expiresInSeconds: number;
  user: User;
}

export interface LoginCodeResponse {
  challengeId: string;
  resendAfterSeconds: number;
}

/** Exactly one of `session` and `signupToken` is set. */
export interface CodeVerificationResponse {
  status: "SIGNED_IN" | "NAME_REQUIRED";
  session: AuthResponse | null;
  signupToken: string | null;
}

/** Who *Continue as ...* would sign in. */
export interface RememberedAccount {
  name: string;
  email: string;
}

export interface SessionResponse {
  status: "SIGNED_IN" | "REMEMBERED" | "NONE";
  session: AuthResponse | null;
  remembered: RememberedAccount | null;
}

// Raw backend DTO shapes (com.campusvibe.event.EventDTO / club.ClubDTO).
// Adapt to EventInstance/Club via app/lib/adapters before rendering.
export interface ApiEvent {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  dateTime: string;
  endTime: string;
  createdAt: string;
  location: string | null;
  price: string | null;
  organizerId: string;
  organizerName: string;
  followers: number;
  images: string[];
  promoted: boolean;
  capacity: number | null;
  registered: number;
  topics: string[];
  formats: string[];
  /** Instagram link for an imported event (post, live story or profile); null otherwise. */
  sourceUrl: string | null;
  room: string | null;
  address: string | null;
  directions: string | null;
  goodToKnow: EventNote[];
  ticketUrl: string | null;
  /** The same on every date of a repeating event. */
  seriesId: string | null;
  repeats: Repeat | null;
  /** The Google place the club picked. Null when it typed the place itself. */
  placeId: string | null;
  /** When people can register or buy a ticket. Null for no limit. */
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
}

export type Repeat = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "CUSTOM";

/** One more date of an event, in Montreal time. Mirrors the backend EventDate. */
export interface EventDate {
  /** `2027-01-15` */
  day: string;
  /** `14:00`. Null for the same time as the event itself. */
  startTime: string | null;
  /** Null to run as long as the event. At or before the start, it is on the next day. */
  endTime: string | null;
}

/** The event form as it was left. Mirrors the backend EventDraftFields. */
export interface EventDraftFields {
  title: string | null;
  description: string | null;
  dateTime: string | null;
  endTime: string | null;
  location: string | null;
  price: string | null;
  capacity: number | null;
  topics: string[] | null;
  formats: string[] | null;
  room: string | null;
  address: string | null;
  directions: string | null;
  goodToKnow: EventNote[] | null;
  ticketUrl: string | null;
  repeats: Repeat | null;
  /** `2027-01-15` */
  repeatUntil: string | null;
  placeId: string | null;
  /** The day of a draft that has no start time yet, `2027-01-15`. */
  startDay: string | null;
  /** The dates after the first, for `CUSTOM`. */
  customDates: EventDate[] | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  /** Whether each date of a repeating event opens in turn. */
  registrationPerDate: boolean | null;
}

/** A place Google suggests. Mirrors the backend PlaceSuggestionDTO. */
export interface PlaceSuggestion {
  placeId: string;
  name: string;
  /** Empty when Google gave none. */
  address: string;
}

/** An event a club has not published. */
export interface EventDraft {
  id: number;
  /** Null for one from Instagram that nobody has matched to a club. Only platform admins see those. */
  clubId: string | null;
  fields: EventDraftFields;
  imageCount: number;
  updatedAt: string;
  /** The Instagram account it was read from, without @. Null for one a person started. */
  importedFrom: string | null;
  sourceUrl: string | null;
  /** What to check before it goes up, one sentence each. */
  reviewReasons: string[];
}

export interface ApiMyEvent {
  event: ApiEvent;
  going: boolean;
  saved: boolean;
  timeChangedAt: string | null;
  placeChangedAt: string | null;
  reminder: boolean;
  registrationOpensChangedAt: string | null;
}

export interface ApiClub {
  id: string;
  name: string;
  description: string | null;
  followers: number;
  logo: string | null;
  socialLinks: string | null;
  featured: boolean;
  images: string[];
  createdAt: string;
  category: string | null;
  interests: string[];
}

/** A club the signed-in user may manage. Mirrors ManagedClubDTO. */
export interface ManagedClub {
  clubId: string;
  clubName: string;
  logo: string | null;
  followers: number;
  /**
   * Null when the caller is a platform admin with no assignment in this club —
   * they may manage it without holding a role in it. Never null in the
   * managed-clubs list, which is built from assignments.
   */
  role: ClubRole | null;
  /** Null until a platform admin sets one — club admins cannot change it. */
  officialEmail: string | null;
  officialEmailVerified: boolean;
}

/** A club's Instagram connection on its dashboard. Mirrors ClubInstagramDTO. */
export interface ClubInstagram {
  /** The handle on the club's contact links, without @, or null. */
  handle: string | null;
  /** Whether the twice-daily scheduled runs import this account. */
  autoImport: boolean;
  /** False when the server has no fetcher or Claude key; Import now would do nothing. */
  importAvailable: boolean;
  /** This club's own Import now run is under way. A scheduled run over other accounts never sets it. */
  running: boolean;
  /** ISO instant this account was last fetched, by any run. */
  lastImportedAt: string | null;
  /** ISO instant Import now opens again after the cooldown, or null. */
  nextImportAllowedAt: string | null;
  eventsFound: number;
  /** The club's latest Import now run; null if it never pressed the button. */
  lastRunStatus: "RUNNING" | "SUCCEEDED" | "PARTIAL" | "FAILED" | null;
  /** Events that run published; null while it runs or if there was none. */
  lastRunPublished: number | null;
  /** Events it left in the club's drafts; null likewise. */
  lastRunDrafted: number | null;
}

/** One import run on the admin dashboard. Mirrors InstagramImportRunDTO. */
export interface InstagramImportRun {
  id: number;
  /** SCHEDULED, or MANUAL for an admin's or a club's Import now. */
  trigger: "SCHEDULED" | "MANUAL";
  status: "RUNNING" | "SUCCEEDED" | "PARTIAL" | "FAILED";
  startedAt: string;
  finishedAt: string | null;
  accountsRequested: number;
  storiesFetched: number;
  postsFetched: number;
  eventsFound: number;
  eventsPublished: number;
  /** Left as drafts for somebody to finish. */
  eventsDrafted: number;
  failures: number;
  /** The one account a club's Import now covered; null for a run over the list. */
  handle: string | null;
  error: string | null;
}

/** The admin dashboard's Instagram import section. Mirrors AdminInstagramDTO. */
export interface AdminInstagram {
  /** N: runs check the first N accounts of the ranked list. */
  accountCount: number;
  totalAccounts: number;
  /** Accounts clubs turned auto-import on for, checked on top of N. */
  clubOptIns: number;
  importAvailable: boolean;
  /** A run over the list is going; Import now waits for it. */
  running: boolean;
  recentRuns: InstagramImportRun[];
}

/** One member of a club's management team. Mirrors ClubAdminDTO. */
export interface ClubAdmin {
  assignmentId: number;
  /** Null while an invitation is outstanding to an address with no account. */
  userId: number | null;
  /** Null in the same case. Render `invitedEmail` instead. */
  userName: string | null;
  userEmail: string | null;
  /** The address the owner invited. Null on rows that were never an invitation. */
  invitedEmail: string | null;
  role: ClubRole;
  status: AssignmentStatus;
  createdAt: string;
  activatedAt: string | null;
}

/**
 * An invitation as the person invited sees it. Mirrors ClubInvitationDTO.
 *
 * Not `ClubAdmin` turned around: this is what someone outside the club is shown
 * before they accept, so it carries the club's identity and none of the other
 * administrators' details.
 */
export interface ClubInvitation {
  invitationId: number;
  clubId: string;
  clubName: string;
  clubLogo: string | null;
  role: ClubRole;
  /** Null if the inviting account has since been deleted. */
  invitedByName: string | null;
  invitedAt: string;
}

/** What becomes of the outgoing owner. Mirrors ClubOwnershipTransfer.OutgoingOwner. */
export type OutgoingOwner = "CLUB_ADMIN" | "REVOKED";

/** Mirrors com.campusvibe.clubadmin.TransferStatus. Only PENDING is live. */
export type TransferStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

/**
 * A club changing hands. Mirrors OwnershipTransferDTO.
 *
 * One shape for both sides: the outgoing owner watching their offer, and the
 * admin deciding whether to take the club. Neither learns anything from it the
 * other could not already see.
 */
export interface OwnershipTransfer {
  transferId: number;
  clubId: string;
  clubName: string;
  clubLogo: string | null;
  fromUserId: number;
  fromUserName: string;
  toUserId: number;
  toUserName: string;
  outgoingBecomes: OutgoingOwner;
  status: TransferStatus;
  createdAt: string;
}

/**
 * What an audit entry records. Mirrors com.campusvibe.clubadmin.ClubAuditAction.
 *
 * The backend sends the raw action and lets the frontend word it, so fixing a
 * typo in the sentence does not mean redeploying the API.
 */
export type ClubAuditAction =
  | "CLUB_CREATED"
  | "CLUB_OWNER_INSTALLED"
  | "CLUB_PROPOSAL_APPROVED"
  | "CLUB_DELETED"
  | "CLUB_OFFICIAL_EMAIL_SET"
  | "CLUB_UPDATED"
  | "CLUB_LOGO_CHANGED"
  | "CLUB_PHOTOS_ADDED"
  | "CLUB_PHOTO_REMOVED"
  | "EVENT_CREATED"
  | "EVENT_IMPORTED"
  | "EVENT_UPDATED"
  | "EVENT_DELETED"
  | "CLUB_ADMIN_INVITED"
  | "CLUB_ADMIN_ADDED"
  | "CLUB_ADMIN_DECLINED"
  | "CLUB_ADMIN_REMOVED"
  | "OWNERSHIP_TRANSFER_REQUESTED"
  | "OWNERSHIP_TRANSFER_COMPLETED"
  | "OWNERSHIP_TRANSFER_DECLINED"
  | "OWNERSHIP_TRANSFER_CANCELLED";

/** Mirrors com.campusvibe.clubadmin.AuditEntityType. */
export type AuditEntityType =
  | "CLUB"
  | "EVENT"
  | "CLUB_ADMIN_ASSIGNMENT"
  | "CLUB_OWNERSHIP_TRANSFER";

/** One line of a club's activity log. Mirrors ClubAuditLogDTO. */
export interface ClubAuditLog {
  id: number;
  action: ClubAuditAction;
  entityType: AuditEntityType;
  entityId: string | null;
  /** Null when the entry has no human behind it, or the account is gone. */
  actorUserId: number | null;
  /** The actor's name as it was at the time, not as it is now. */
  actorName: string;
  /** Snapshotted context for rendering the line. Absent keys are normal. */
  metadata: Record<string, string> | null;
  createdAt: string;
}

/**
 * A proposal for a club that does not exist yet.
 *
 * <p>Mirrors ClubCreationRequestDTO. Distinct from ClubAdminRequest, which is a
 * claim on a club that already exists: the two render as one Pending requests
 * list on /admin but approve through different endpoints, because approving a
 * proposal has to create the club first.
 */
export interface ClubCreationRequest {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  /** What clubs.id becomes on approval. Reserved while the proposal is pending. */
  proposedSlug: string;
  name: string;
  description: string | null;
  category: string | null;
  interests: string[];
  message: string | null;
  /**
   * The club's six contact values as a JSON string, the same shape
   * `ApiClub.socialLinks` carries — null when the requester filled in none of
   * them. Parse it with `parseSocialLinks`; the server normalised it, so what
   * is here is always our JSON.
   */
  socialLinks: string | null;
  /** Pictures are fetched one by one, by admins only, until the club is approved. */
  hasLogo: boolean;
  imageCount: number;
  /** Asked to be under Featured clubs. Approving does not do it. */
  featured: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedAt: string | null;
  /** The club the approval produced. Null on every pending and rejected row. */
  createdClubId: string | null;
}

export interface ClubAdminRequest {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  clubId: string;
  clubName: string;
  message: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedAt: string | null;
}

// Page Types
export type RootLayoutProps = Readonly<{
  children: ReactNode;
}>

export type ClubPageProps = {
  params: Promise<{
    clubId: string;
  }>;
}

export type EventPageProps = {
  params: Promise<{
    eventId: string;
  }>;
}

export type PlannerPageProps = {
  searchParams: Promise<{
    prompt?: string | string[];
  }>;
}

// Components Types
export type PillProps = {
    children: ReactNode
    className?: string
}

/**
 * What an ordinary user submits to propose a club.
 *
 * The same descriptive fields as `NewClub` plus a message, and deliberately no
 * images: a proposal has no club id to hang an S3 key off. The requester adds
 * them from `/manage/[clubId]` once approval makes them the owner.
 */
export interface NewClubProposal {
  name: string;
  description: string;
  category: string | null;
  interests: string[];
  message: string;
  /**
   * The club's contact links, carried onto the club when an admin approves.
   *
   * Optional on this path, unlike the admin form where the contact email is
   * required — a student proposing a club may not have an address for it yet.
   */
  socialLinks: ClubSocialLinks;
  /** Asks to be under Featured clubs. */
  featured: boolean;
}

/**
 * A club's public contact links.
 *
 * Stored backend-side as a JSON string in one `clubs.social_links` column, not
 * as columns — `ApiClub.socialLinks` is therefore `string | null` and
 * `adapters.toClub` parses it. Named here so the create form, the update call
 * and `Club` all agree on the shape rather than repeating the object literal.
 */
export interface ClubSocialLinks {
  email: string;
  website: string;
  facebook: string;
  instagram: string;
  /**
   * Whole links, not handles, unlike `instagram` above (Arpan, 2026-09-16). A
   * club's LinkedIn may be a /company/, /school/ or /groups/ path, which a bare
   * handle cannot express, and a Linktree is only ever pasted entire. Both go
   * through `normaliseWebLink` on the way in and `WebLinks.normalise` on the
   * server, exactly as `website` and `facebook` do.
   */
  linkedin: string;
  linktree: string;
}

export interface ClubFormData {
  name: string;
  description: string;
  /** The pictures go up one by one, once there is a club or a proposal to hold them. */
  logo: File | null;
  /** At most five. The first is the cover. */
  photos: File[];
  /** A `club_categories` slug. */
  category: string | null;
  /** `interest_catalogue` slugs — what the club is about, capped at eight. */
  interests: string[];
  /** Sent as a `PUT` on the club once it exists, like the uploads above. */
  socialLinks: ClubSocialLinks;
  /** Under Featured clubs on the homepage. In a proposal it is only a request. */
  featured: boolean;
  /**
   * Why the requester should run this club. Proposal path only — a platform
   * admin creating a club directly is not asking anyone's permission.
   */
  message: string;
}

// Error Types
export interface FormErrors {
  name?: string;
  description?: string;
  category?: string;
  logo?: string;
  photos?: string;
  social?: string;
  /** The proposal path's note to the reviewer. */
  message?: string;
  general?: string;
}