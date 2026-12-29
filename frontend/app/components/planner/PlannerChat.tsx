"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import AssistantMessage from "@/app/components/planner/AssistantMessage";
import PlannerComposer from "@/app/components/planner/PlannerComposer";
import PlannerEmptyState from "@/app/components/planner/PlannerEmptyState";
import PlannerTitle from "@/app/components/planner/PlannerTitle";
import { usePlanner } from "@/app/components/planner/PlannerProvider";
import { useAuthModal } from "@/app/lib/auth-modal-context";
import { chatToEvict, PLANNER_PROMPT_KEY } from "@/app/lib/planner";

const PLACEHOLDER = "Tell me when you're free";

/**
 * The right-hand pane: a new chat, or the thread of an existing one, with the
 * message box pinned under it. State lives in PlannerProvider; this component
 * owns only the draft and which view to show.
 */
export default function PlannerChat({
  conversationId,
  initialPrompt = "",
}: {
  conversationId: string | null;
  /** From the home page banner, sent as the first message of a new chat. */
  initialPrompt?: string;
}) {
  const planner = usePlanner();
  const { status, usage, threads, streamingId, loadThread, send, retry, stop, reload } = planner;
  const { openAuth } = useAuthModal();
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  /** Asked by a guest who has just signed up; sent once their chats are ready. */
  const [queued, setQueued] = useState<string | null>(null);
  const promptHandled = useRef(false);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const thread = conversationId ? threads[conversationId] : undefined;
  const messagesLeft = usage ? Math.max(0, usage.limit - usage.used) : null;
  const streaming = streamingId !== null;

  useEffect(() => {
    if (conversationId && status === "ready") loadThread(conversationId);
  }, [conversationId, status, loadThread]);

  // A prompt typed before signing in comes back into the box. It is not sent
  // on its own: a message spends one of the day's fifteen.
  useEffect(() => {
    const stashed = sessionStorage.getItem(PLANNER_PROMPT_KEY);
    if (stashed) setDraft(stashed);
  }, []);

  // The home page banner's prompt is sent once, as soon as the planner is ready.
  useEffect(() => {
    if (promptHandled.current || conversationId || !initialPrompt) return;
    if (status === "loading") return;
    promptHandled.current = true;
    if (status === "ready" && messagesLeft !== 0) {
      void submit(initialPrompt);
    } else {
      setDraft(initialPrompt);
    }
    // submit is recreated each render and reads current state; the ref makes this run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, conversationId, initialPrompt, messagesLeft]);

  useEffect(() => {
    if (queued === null || status !== "ready") return;
    setQueued(null);
    void submit(queued);
    // As above: submit reads current state, and clearing `queued` runs this once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, status]);

  const messageCount = thread?.messages.length ?? 0;
  const lastContentLength = thread?.messages[messageCount - 1]?.content.length ?? 0;
  useEffect(() => {
    threadEndRef.current?.scrollIntoView?.({ block: "end" });
  }, [messageCount, lastContentLength]);

  async function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (status === "guest") {
      sessionStorage.setItem(PLANNER_PROMPT_KEY, trimmed);
      setDraft(trimmed);
      setNeedsSignIn(true);
      askToSignUp(trimmed);
      return;
    }
    if (status !== "ready") return;
    setDraft("");
    sessionStorage.removeItem(PLANNER_PROMPT_KEY);
    const accepted = await send(conversationId, trimmed);
    if (!accepted) setDraft(trimmed);
  }

  function askToSignUp(text: string) {
    openAuth("Sign up to plan your night", { onSignedIn: () => setQueued(text) });
  }

  if (status === "loading") {
    return <CenteredPane><p role="status" className="text-center text-[17px] text-haze-200">Loading your chats</p></CenteredPane>;
  }

  if (status === "unavailable") {
    return (
      <CenteredPane>
        <NightMessage
          headingLevel="h1"
          title="The planner is unavailable"
          body="It could not be reached just now. Your chats are safe; try again in a few minutes."
          action={<NightButton onClick={reload}>Try again</NightButton>}
        />
      </CenteredPane>
    );
  }

  if (conversationId && status === "guest") {
    return (
      <CenteredPane>
        <NightMessage
          headingLevel="h1"
          title="Sign in to see this chat"
          body="Planner chats are saved to your account."
          action={<NightButton onClick={() => openAuth("Sign in to see your planner chats")}>Sign in</NightButton>}
        />
      </CenteredPane>
    );
  }

  if (!conversationId) {
    const evict = status === "ready" ? chatToEvict(planner.conversations) : null;
    return (
      <PlannerEmptyState
        evictTitle={evict ? evict.title || "New chat" : null}
        // One tap plans. Typing the same words first would add nothing.
        onStarter={submit}
        startersDisabled={streaming || messagesLeft === 0}
        composer={
          <PlannerComposer
            value={draft}
            onChange={(value) => {
              setDraft(value);
              setNeedsSignIn(false);
            }}
            onSubmit={submit}
            sendDisabled={streaming}
            messagesLeft={messagesLeft}
            limit={usage?.limit}
            placeholder={PLACEHOLDER}
          />
        }
        notice={
          // Gated on status too: signing in from the modal leaves this page
          // mounted, and the prompt to sign in must not outlive the reason for it.
          needsSignIn && status === "guest" ? (
            <div
              role="status"
              className="flex w-full flex-col items-center gap-3 rounded-2xl bg-night-800 p-4 sm:flex-row sm:justify-between sm:pl-6"
            >
              <p className="text-[17px]">Sign up to get your plan. Your message is kept.</p>
              <NightButton onClick={() => askToSignUp(draft)}>Sign up</NightButton>
            </div>
          ) : planner.newChatError ? (
            <p role="alert" className="text-[17px] text-neon-red">
              {planner.newChatError}
            </p>
          ) : null
        }
      />
    );
  }

  if (!thread || thread.status === "loading") {
    return <CenteredPane><p role="status" className="text-center text-[17px] text-haze-200">Loading this chat</p></CenteredPane>;
  }

  if (thread.status === "missing") {
    return (
      <CenteredPane>
        <NightMessage
          headingLevel="h1"
          title="This chat is gone"
          body="It was deleted, or it was your oldest chat and made room for a new one."
          action={<NightButton onClick={() => router.replace("/planner")}>Start a new chat</NightButton>}
        />
      </CenteredPane>
    );
  }

  if (thread.status === "error") {
    return (
      <CenteredPane>
        <NightMessage
          headingLevel="h1"
          title="This chat didn't load"
          body="Something went wrong on our side."
          action={<NightButton onClick={() => loadThread(conversationId)}>Try again</NightButton>}
        />
      </CenteredPane>
    );
  }

  const lastMessage = thread.messages[thread.messages.length - 1];

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[848px] flex-col gap-6 px-4 pb-8 lg:gap-[22px] lg:px-6 lg:pt-1.5">
          <PlannerTitle />
          {thread.messages.map((message) =>
            message.role === "user" ? (
              <p
                key={message.id}
                className="max-w-[90%] self-end rounded-t-2xl rounded-br-[4px] rounded-bl-2xl bg-neon-lavender px-4 py-3 text-[17px] leading-snug font-medium break-words whitespace-pre-wrap text-night-900 lg:max-w-[600px] lg:px-5 lg:text-lg"
              >
                {message.content}
              </p>
            ) : (
              <AssistantMessage
                key={message.id}
                message={message}
                onFollowUp={submit}
                followUpsDisabled={streaming || messagesLeft === 0}
                onRetry={
                  message.status === "failed" && message === lastMessage && !streaming
                    ? () => retry(conversationId, message.id)
                    : undefined
                }
              />
            ),
          )}
          <div ref={threadEndRef} />
        </div>
      </div>
      {/* The extra room on a phone is for the disco ball, which stands above the tab bar. */}
      <div className="mx-auto w-full max-w-[848px] flex-none px-4 pt-3 pb-12 lg:px-6 lg:pb-0">
        <PlannerComposer
          value={draft}
          onChange={setDraft}
          onSubmit={submit}
          onStop={stop}
          streaming={streamingId === conversationId}
          sendDisabled={streaming}
          messagesLeft={messagesLeft}
          limit={usage?.limit}
          placeholder={PLACEHOLDER}
        />
      </div>
    </>
  );
}

function CenteredPane({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-20 lg:px-6">
      <div className="w-full max-w-xl">{children}</div>
    </div>
  );
}
