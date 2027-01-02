import type { PlannerAction, PlannerConversationSummary, PlannerPickKind } from "@/app/types";

/**
 * AI planner helpers that need no server: the prompt stash, the chip lists and
 * the labels the page derives. Endpoint calls are in `planner-api.ts`.
 */

/** Guest prompts survive the trip through sign-in under this key. */
export const PLANNER_PROMPT_KEY = "campusvibe.planner.prompt";

/** Saved chats per user. Starting one more deletes the least recently active. */
export const MAX_CONVERSATIONS = 15;

/** The server rejects a longer message. */
export const MAX_PROMPT_LENGTH = 1000;

export interface PlannerStarter {
  label: string;
  /** What is sent. Longer than the label, so the planner has something to go on. */
  prompt: string;
}

/** On the home page banner, where the person has not said they want a plan yet. */
export const BANNER_STARTERS: PlannerStarter[] = [
  { label: "Something free with food", prompt: "Find something free with food this week" },
  { label: "Meet people in my program", prompt: "Help me meet people in my program" },
  { label: "Sunday, outdoors", prompt: "Find something outdoors this Sunday" },
];

/** On a new chat. */
export const CHAT_STARTERS: PlannerStarter[] = [
  { label: "Plan my weekend", prompt: "Plan my weekend around campus events I'd enjoy" },
  { label: "Find free events", prompt: "Find free events happening this week" },
  { label: "Beginner-friendly clubs", prompt: "Show me beginner-friendly clubs with social events" },
];

/** Below this many messages left, the box says how many. */
export const LOW_MESSAGES = 3;

/** Follow-ups offered under an answer, chosen by what the answer recommended. */
export const FOLLOW_UPS: Record<PlannerPickKind, string[]> = {
  event: ["Make it free", "Something calmer", "Swap the first"],
  club: ["Upcoming events from these clubs", "Clubs like these"],
};

export type ConversationGroup = {
  label: "Today" | "Previous 7 days" | "Older";
  conversations: PlannerConversationSummary[];
};

/** Most recent first, bucketed by the viewer's local day. Empty groups are left out. */
export function groupConversations(
  conversations: PlannerConversationSummary[],
  now: Date = new Date(),
): ConversationGroup[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7).getTime();
  const groups: ConversationGroup[] = [
    { label: "Today", conversations: [] },
    { label: "Previous 7 days", conversations: [] },
    { label: "Older", conversations: [] },
  ];
  const sorted = [...conversations].sort(
    (a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime(),
  );
  for (const conversation of sorted) {
    const at = conversation.lastActiveAt.getTime();
    const group = at >= startOfToday ? groups[0] : at >= weekAgo ? groups[1] : groups[2];
    group.conversations.push(conversation);
  }
  return groups.filter((group) => group.conversations.length > 0);
}

/** The chat a new one would replace: the least recently active, once the cap is reached. */
export function chatToEvict(
  conversations: PlannerConversationSummary[],
): PlannerConversationSummary | null {
  if (conversations.length < MAX_CONVERSATIONS) return null;
  return conversations.reduce((oldest, c) =>
    c.lastActiveAt.getTime() < oldest.lastActiveAt.getTime() ? c : oldest,
  );
}

/** A chat's title as the sidebar shows it before the server has named it. */
export function titleFromPrompt(prompt: string): string {
  const flat = prompt.replace(/\s+/g, " ").trim();
  return flat.length > 60 ? `${flat.slice(0, 59)}…` : flat;
}

/**
 * One line saying what the agent did, or why it did not (ADR-023). The
 * calendar link itself is rendered beside the line; this is only the words.
 */
export function actionSentence(action: PlannerAction): string {
  const { type, name, outcome } = action;
  if (outcome === "ended") return `${name} has already ended`;
  if (outcome === "full") return `${name} is full`;
  if (outcome === "not_open") return `${name} has not opened yet. Its page says when it does`;
  if (outcome === "registration_closed") return `Registration for ${name} is closed`;
  if (outcome === "needs_ticket") return `${name} needs a ticket. Get it from the event's page`;
  if (outcome === "needs_registration") {
    return `${name} has its own registration page. Register from the event's page`;
  }
  if (outcome === "not_found" || outcome === "not_allowed") return `Couldn't find ${name} here`;
  const done = outcome === "done" || outcome === "offered";
  switch (type) {
    case "follow":
      return done ? `Followed ${name}` : `Already following ${name}`;
    case "unfollow":
      return done ? `Unfollowed ${name}` : `You weren't following ${name}`;
    case "rsvp":
      return done ? `You're going to ${name}` : `Already going to ${name}`;
    case "cancel_rsvp":
      return done ? `Cancelled your RSVP to ${name}` : `You hadn't RSVPed to ${name}`;
    case "save":
      return done ? `Saved ${name}` : `${name} is already saved`;
    case "unsave":
      return done ? `Removed ${name} from saved` : `${name} wasn't saved`;
    case "calendar":
      return action.event ? `Add ${name} to Google Calendar` : `${name} can no longer be added`;
  }
}

/** The chat id in `/planner/{id}`, or null on a new chat. */
export function activeChatId(pathname: string): string | null {
  const match = pathname.match(/^\/planner\/([^/]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}
