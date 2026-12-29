import Image from "next/image";
import type { ReactNode } from "react";
import { CHAT_STARTERS, MAX_CONVERSATIONS } from "@/app/lib/planner";

/**
 * A new chat: the disco ball, one question, the message box and three ways to
 * start. At the chat cap it names the chat that sending will delete, before
 * anything is deleted: the server removes it only when the first message goes out.
 */
export default function PlannerEmptyState({
  evictTitle,
  composer,
  notice,
  onStarter,
  startersDisabled = false,
}: {
  /** The least recently active chat, when 15 are saved; null otherwise. */
  evictTitle: string | null;
  composer: ReactNode;
  /** A sign-in prompt or a failed start, shown under the message box. */
  notice?: ReactNode;
  onStarter: (prompt: string) => void;
  startersDisabled?: boolean;
}) {
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto px-4 lg:px-6">
      {/* m-auto and not justify-center, which would cut the top off when the
          content is taller than the screen, as with a phone's keyboard open. */}
      <div className="m-auto flex w-full max-w-[720px] flex-col items-center gap-6 py-12 lg:gap-7 lg:py-4">
        <Image
          src="/night/disco-ball.svg"
          alt=""
          width={190}
          height={190}
          unoptimized
          loading="eager"
          className="h-36 w-36 lg:h-[190px] lg:w-[190px]"
        />
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-display text-[32px] leading-[1.08] font-black text-balance lg:text-[50px] lg:whitespace-nowrap">
            Not sure what to do?
          </h1>
          <p className="text-lg text-balance text-haze-100 lg:text-[21px]">
            Tell me when you&apos;re free and what you feel like. I&apos;ll find the events.
          </p>
        </div>

        {evictTitle !== null && (
          <p role="note" className="w-full rounded-2xl bg-night-800 px-5 py-4 text-[17px]">
            You have {MAX_CONVERSATIONS} saved chats, the most you can keep. Starting this one
            deletes your oldest, <b>{evictTitle}</b>.
          </p>
        )}

        <div className="w-full">{composer}</div>
        {notice}

        <ul aria-label="Ways to start" className="flex flex-wrap justify-center gap-2.5">
          {CHAT_STARTERS.map(({ label, prompt }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => onStarter(prompt)}
                disabled={startersDisabled}
                className="h-12 cursor-pointer rounded-xl bg-night-700 px-5 text-base font-semibold hover:bg-night-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
