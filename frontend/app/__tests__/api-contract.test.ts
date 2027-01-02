import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type {
  ApiClub,
  ApiEvent,
  ApiEventCounts,
  ApiMyEvent,
  ApiPlannerAction,
  ApiPlannerConversation,
  ApiPlannerConversationList,
  ApiPlannerConversationSummary,
  ApiPlannerCreatedConversation,
  ApiPlannerMessage,
  ApiPlannerPick,
  ApiPlannerReplyDone,
  ApiPlannerUsage,
  AuthResponse,
  CodeVerificationResponse,
  LoginCodeResponse,
  RememberedAccount,
  SessionResponse,
  ClubAdmin,
  ClubAdminRequest,
  ClubCreationRequest,
  ClubAuditLog,
  ClubCategory,
  ClubInvitation,
  EventDraft,
  EventDate,
  EventDraftFields,
  EventFormat,
  EventNote,
  PlaceSuggestion,
  EventParticipants,
  Interest,
  ManagedClub,
  ClubInstagram,
  AdminInstagram,
  InstagramImportRun,
  NotificationPreferences,
  OwnershipTransfer,
  ProfileSocialLinks,
  User,
  UserProfile,
} from "@/app/types";

/**
 * The frontend half of the API contract.
 *
 * `app/types/index.ts` is a hand-written mirror of the backend's records —
 * there is no OpenAPI generation and no shared package. So renaming a field in
 * `EventDTO` used to break this app with nothing failing anywhere: the backend
 * suite passed, this suite passed, and the defect surfaced in a browser.
 * Neither side can catch that alone, because neither knows the other's types.
 *
 * Both sides now assert against one file, `contracts/api-dto-fields.json`.
 * `ApiContractTest.java` proves the backend serialises exactly those names;
 * this proves the interfaces below declare exactly those names. Agreeing with
 * the same file is what makes them agree with each other.
 *
 * There are two layers here, and they catch different mistakes:
 *
 *   - `Record<keyof T, true>` is a COMPILE-TIME check. Remove a field from the
 *     interface and the object below has an excess property; add one and the
 *     object is missing a key. Either way `npm run type-check` fails, naming
 *     the field, before any test runs.
 *   - The assertions are a RUNTIME check against the backend's list. This is
 *     the one that catches the case that matters: the interface and the record
 *     drifting apart.
 */

const CONTRACT: Record<string, string[]> = JSON.parse(
  readFileSync(
    resolve(__dirname, "..", "..", "..", "contracts", "api-dto-fields.json"),
    "utf8",
  ),
);

// Keying on `keyof T` is the whole point — these are not free-standing lists of
// strings, they are exhaustive over the interface. Do not replace them with
// `string[]`, which would compile happily while the interface changed.
const eventFields: Record<keyof ApiEvent, true> = {
  slug: true,
  id: true,
  title: true,
  description: true,
  dateTime: true,
  endTime: true,
  createdAt: true,
  location: true,
  price: true,
  organizerId: true,
  organizerName: true,
  followers: true,
  images: true,
  promoted: true,
  capacity: true,
  registered: true,
  topics: true,
  formats: true,
  sourceUrl: true,
  room: true,
  address: true,
  directions: true,
  goodToKnow: true,
  ticketUrl: true,
  seriesId: true,
  repeats: true,
  placeId: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
};

const eventDraftFields: Record<keyof EventDraft, true> = {
  id: true,
  clubId: true,
  fields: true,
  imageCount: true,
  updatedAt: true,
  importedFrom: true,
  sourceUrl: true,
  reviewReasons: true,
};

const eventDraftFormFields: Record<keyof EventDraftFields, true> = {
  title: true,
  description: true,
  dateTime: true,
  endTime: true,
  location: true,
  price: true,
  capacity: true,
  topics: true,
  formats: true,
  room: true,
  address: true,
  directions: true,
  goodToKnow: true,
  ticketUrl: true,
  repeats: true,
  repeatUntil: true,
  startDay: true,
  customDates: true,
  placeId: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  registrationPerDate: true,
};

const placeSuggestionFields: Record<keyof PlaceSuggestion, true> = {
  placeId: true,
  name: true,
  address: true,
};

const eventCountsFields: Record<keyof ApiEventCounts, true> = {
  eventId: true,
  slug: true,
  title: true,
  dateTime: true,
  endTime: true,
  going: true,
  saved: true,
  newGoing: true,
  reminders: true,
};

const eventParticipantsFields: Record<keyof EventParticipants, true> = {
  going: true,
  saved: true,
  names: true,
};

const eventDateFields: Record<keyof EventDate, true> = { day: true, startTime: true, endTime: true };
const eventNoteFields: Record<keyof EventNote, true> = { title: true, text: true };

const clubFields: Record<keyof ApiClub, true> = {
  id: true,
  name: true,
  description: true,
  followers: true,
  logo: true,
  socialLinks: true,
  featured: true,
  images: true,
  createdAt: true,
  category: true,
  interests: true,
};

const userFields: Record<keyof User, true> = {
  id: true,
  name: true,
  email: true,
  roles: true,
  createdAt: true,
  emailVerified: true,
  authProvider: true,
};

const myEventFields: Record<keyof ApiMyEvent, true> = {
  event: true,
  going: true,
  saved: true,
  timeChangedAt: true,
  placeChangedAt: true,
  reminder: true,
  registrationOpensChangedAt: true,
};

const loginCodeFields: Record<keyof LoginCodeResponse, true> = {
  challengeId: true,
  resendAfterSeconds: true,
};

const codeVerificationFields: Record<keyof CodeVerificationResponse, true> = {
  status: true,
  session: true,
  signupToken: true,
};

const sessionFields: Record<keyof SessionResponse, true> = {
  status: true,
  session: true,
  remembered: true,
};

const rememberedAccountFields: Record<keyof RememberedAccount, true> = {
  name: true,
  email: true,
};

const authResponseFields: Record<keyof AuthResponse, true> = {
  token: true,
  expiresInSeconds: true,
  user: true,
};

const clubAdminRequestFields: Record<keyof ClubAdminRequest, true> = {
  id: true,
  userId: true,
  userName: true,
  userEmail: true,
  clubId: true,
  clubName: true,
  message: true,
  status: true,
  requestedAt: true,
  reviewedAt: true,
};

const clubCreationRequestFields: Record<keyof ClubCreationRequest, true> = {
  id: true,
  userId: true,
  userName: true,
  userEmail: true,
  proposedSlug: true,
  name: true,
  description: true,
  category: true,
  interests: true,
  message: true,
  socialLinks: true,
  hasLogo: true,
  imageCount: true,
  featured: true,
  status: true,
  requestedAt: true,
  reviewedAt: true,
  createdClubId: true,
};

const clubAdminFields: Record<keyof ClubAdmin, true> = {
  assignmentId: true,
  userId: true,
  userName: true,
  userEmail: true,
  invitedEmail: true,
  role: true,
  status: true,
  createdAt: true,
  activatedAt: true,
};

const clubInvitationFields: Record<keyof ClubInvitation, true> = {
  invitationId: true,
  clubId: true,
  clubName: true,
  clubLogo: true,
  role: true,
  invitedByName: true,
  invitedAt: true,
};

const ownershipTransferFields: Record<keyof OwnershipTransfer, true> = {
  transferId: true,
  clubId: true,
  clubName: true,
  clubLogo: true,
  fromUserId: true,
  fromUserName: true,
  toUserId: true,
  toUserName: true,
  outgoingBecomes: true,
  status: true,
  createdAt: true,
};

const clubAuditLogFields: Record<keyof ClubAuditLog, true> = {
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  actorUserId: true,
  actorName: true,
  metadata: true,
  createdAt: true,
};

const managedClubFields: Record<keyof ManagedClub, true> = {
  clubId: true,
  clubName: true,
  logo: true,
  followers: true,
  role: true,
  officialEmail: true,
  officialEmailVerified: true,
};

const clubInstagramFields: Record<keyof ClubInstagram, true> = {
  handle: true,
  autoImport: true,
  importAvailable: true,
  running: true,
  lastImportedAt: true,
  nextImportAllowedAt: true,
  eventsFound: true,
  lastRunStatus: true,
  lastRunPublished: true,
  lastRunDrafted: true,
};

const adminInstagramFields: Record<keyof AdminInstagram, true> = {
  accountCount: true,
  totalAccounts: true,
  clubOptIns: true,
  importAvailable: true,
  running: true,
  recentRuns: true,
};

const instagramImportRunFields: Record<keyof InstagramImportRun, true> = {
  id: true,
  trigger: true,
  status: true,
  startedAt: true,
  finishedAt: true,
  accountsRequested: true,
  storiesFetched: true,
  postsFetched: true,
  eventsFound: true,
  eventsPublished: true,
  eventsDrafted: true,
  failures: true,
  handle: true,
  error: true,
};

const userProfileFields: Record<keyof UserProfile, true> = {
  bio: true,
  faculty: true,
  degree: true,
  subjects: true,
  socialLinks: true,
  interests: true,
  showInterests: true,
  showSocialLinks: true,
};

// Pinned separately because the contract records a nested object as one field
// name: `userProfileFields` above contributes `socialLinks` and says nothing
// about what is inside it. Without an entry of its own, renaming `instagram` on
// either side would break the app with both suites still green.
const profileSocialLinksFields: Record<keyof ProfileSocialLinks, true> = {
  instagram: true,
  facebook: true,
  linkedin: true,
};

const notificationPreferencesFields: Record<keyof NotificationPreferences, true> = {
  eventReminders: true,
  clubAnnouncements: true,
  weeklyDigest: true,
  newFollowerEvents: true,
  productNews: true,
  eventChanges: true,
  clubTeamUpdates: true,
  registrationReminders: true,
  teamUpdateFrequency: true,
};

const interestFields: Record<keyof Interest, true> = {
  slug: true,
  label: true,
  parentSlug: true,
};

const clubCategoryFields: Record<keyof ClubCategory, true> = {
  slug: true,
  label: true,
};

const eventFormatFields: Record<keyof EventFormat, true> = {
  slug: true,
  label: true,
  groupLabel: true,
};

// The planner (spec 2026-09-16-planner-backend). ApiPlannerReplyDone is the
// stream's closing done frame rather than a response body; it crosses the wire
// all the same.
const plannerPickFields: Record<keyof ApiPlannerPick, true> = {
  kind: true,
  id: true,
  reason: true,
};

const plannerUsageFields: Record<keyof ApiPlannerUsage, true> = {
  used: true,
  limit: true,
  resetsAt: true,
};

const plannerConversationSummaryFields: Record<keyof ApiPlannerConversationSummary, true> = {
  id: true,
  title: true,
  lastActiveAt: true,
};

const plannerConversationListFields: Record<keyof ApiPlannerConversationList, true> = {
  conversations: true,
  usage: true,
};

const plannerCreatedConversationFields: Record<keyof ApiPlannerCreatedConversation, true> = {
  conversation: true,
  evictedId: true,
};

const plannerActionFields: Record<keyof ApiPlannerAction, true> = {
  type: true,
  targetKind: true,
  id: true,
  name: true,
  outcome: true,
  event: true,
};

const plannerMessageFields: Record<keyof ApiPlannerMessage, true> = {
  id: true,
  role: true,
  content: true,
  status: true,
  picks: true,
  events: true,
  clubs: true,
  actions: true,
  createdAt: true,
};

const plannerConversationFields: Record<keyof ApiPlannerConversation, true> = {
  id: true,
  title: true,
  lastActiveAt: true,
  messages: true,
};

const plannerReplyDoneFields: Record<keyof ApiPlannerReplyDone, true> = {
  messageId: true,
  picks: true,
  events: true,
  clubs: true,
  actions: true,
  usage: true,
  conversation: true,
};

/** Backend DTO name → the TypeScript interface mirroring it. */
const MIRRORS: Record<string, Record<string, true>> = {
  EventDTO: eventFields,
  EventCountsDTO: eventCountsFields,
  EventParticipantsDTO: eventParticipantsFields,
  EventNote: eventNoteFields,
  EventDate: eventDateFields,
  PlaceSuggestionDTO: placeSuggestionFields,
  EventDraftDTO: eventDraftFields,
  EventDraftFields: eventDraftFormFields,
  ClubDTO: clubFields,
  UserDTO: userFields,
  MyEventDTO: myEventFields,
  AuthenticationResponse: authResponseFields,
  LoginCodeResponse: loginCodeFields,
  CodeVerificationResponse: codeVerificationFields,
  SessionResponse: sessionFields,
  RememberedAccountDTO: rememberedAccountFields,
  ClubAdminRequestDTO: clubAdminRequestFields,
  ClubCreationRequestDTO: clubCreationRequestFields,
  ClubAdminDTO: clubAdminFields,
  ClubInvitationDTO: clubInvitationFields,
  OwnershipTransferDTO: ownershipTransferFields,
  ClubAuditLogDTO: clubAuditLogFields,
  ManagedClubDTO: managedClubFields,
  ClubInstagramDTO: clubInstagramFields,
  AdminInstagramDTO: adminInstagramFields,
  InstagramImportRunDTO: instagramImportRunFields,
  UserProfileDTO: userProfileFields,
  ProfileSocialLinksDTO: profileSocialLinksFields,
  NotificationPreferencesDTO: notificationPreferencesFields,
  InterestDTO: interestFields,
  ClubCategoryDTO: clubCategoryFields,
  EventFormatDTO: eventFormatFields,
  PlannerPickDTO: plannerPickFields,
  PlannerUsageDTO: plannerUsageFields,
  PlannerConversationSummaryDTO: plannerConversationSummaryFields,
  PlannerConversationListDTO: plannerConversationListFields,
  PlannerCreatedConversationDTO: plannerCreatedConversationFields,
  PlannerActionDTO: plannerActionFields,
  PlannerMessageDTO: plannerMessageFields,
  PlannerConversationDTO: plannerConversationFields,
  PlannerReplyDoneDTO: plannerReplyDoneFields,
};

describe("API contract", () => {
  it.each(Object.keys(MIRRORS))(
    "%s — the TypeScript mirror declares exactly the agreed fields",
    (dto) => {
      expect(CONTRACT[dto]).toBeDefined();
      expect(Object.keys(MIRRORS[dto]).sort()).toEqual([...CONTRACT[dto]].sort());
    },
  );

  it("mirrors every type the contract names", () => {
    // Without this, adding a DTO to the contract without a TypeScript mirror
    // passes silently — the loop above only checks what it already knows about.
    // Keys beginning with $ are documentation, not types.
    const documented = Object.keys(CONTRACT)
      .filter((key) => !key.startsWith("$"))
      .sort();

    expect(documented).toEqual(Object.keys(MIRRORS).sort());
  });
});
