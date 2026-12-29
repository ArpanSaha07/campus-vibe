"use client";

import { PanelLeftClose, Plus, X } from "lucide-react";
import Link from "next/link";
import ConversationRow from "@/app/components/planner/ConversationRow";
import MessageMeter from "@/app/components/planner/MessageMeter";
import type { ThreadState } from "@/app/components/planner/PlannerProvider";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import { groupConversations, MAX_CONVERSATIONS } from "@/app/lib/planner";
import type { PlannerConversationSummary, PlannerUsage } from "@/app/types";

/** The picture of the first thing a chat recommended, if the chat is loaded. */
function chatImage(thread: ThreadState | undefined): string | undefined {
  const pick = thread?.messages.find((message) => message.picks.length > 0)?.picks[0];
  if (!pick) return undefined;
  return pick.kind === "event" ? pick.event.images[0] : pick.club.logo || undefined;
}

/**
 * Saved chats, newest first and grouped by day, with the day's messages at the
 * foot. The same panel sits beside the conversation on desktop and in the
 * drawer on a phone, where New chat moves down to the thumb.
 */
export default function ConversationSidebar({
  conversations,
  threads,
  activeId,
  usage,
  onDelete,
  onClose,
  closeLabel,
  onNavigate,
  newChatAtBottom = false,
  now,
}: {
  conversations: PlannerConversationSummary[];
  threads: Record<string, ThreadState>;
  activeId: string | null;
  usage: PlannerUsage | null;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
  closeLabel: string;
  /** Called when a link inside is followed, so the drawer can close. */
  onNavigate?: () => void;
  newChatAtBottom?: boolean;
  /** Injected by tests; the grouping reads the clock otherwise. */
  now?: Date;
}) {
  const groups = groupConversations(conversations, now);
  const newChat = (
    <Link
      href="/planner"
      onClick={onNavigate}
      className={nightButtonClasses("pink", "md", "mx-3 h-[52px] flex-none rounded-xl text-[17px]")}
    >
      <Plus className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
      New chat
    </Link>
  );

  return (
    <nav aria-label="Your chats" className="flex h-full flex-col gap-3 px-2 pt-4 pb-5 lg:px-2">
      <div className="flex flex-none items-center justify-between pr-1 pl-3">
        <h2 className="font-neon text-[22px] leading-tight font-bold">Your chats</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl hover:bg-night-600"
        >
          {newChatAtBottom ? (
            <X className="h-[22px] w-[22px]" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-[22px] w-[22px]" aria-hidden="true" />
          )}
        </button>
      </div>

      {!newChatAtBottom && newChat}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {groups.length === 0 && (
          <p className="px-3 pt-3 text-[17px] text-haze-200">Your chats will show up here.</p>
        )}
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label} className="mb-4">
            <h3 className="mb-1.5 px-3 text-[15px] font-semibold text-haze-200">{group.label}</h3>
            <ul>
              {group.conversations.map((conversation) => (
                <ConversationRow
                  key={conversation.id}
                  conversation={conversation}
                  image={chatImage(threads[conversation.id])}
                  active={conversation.id === activeId}
                  onDelete={onDelete}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {newChatAtBottom && newChat}

      {usage && (
        <div className="flex flex-none flex-col gap-2 px-3">
          <MessageMeter usage={usage} />
          <p className="flex justify-between text-[15px] text-haze-200">
            <span>Resets at midnight</span>
            <span>
              {conversations.length} of {MAX_CONVERSATIONS} chats
            </span>
          </p>
        </div>
      )}
    </nav>
  );
}
