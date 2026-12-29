"use client";

import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Square } from "lucide-react";
import { LOW_MESSAGES, MAX_PROMPT_LENGTH } from "@/app/lib/planner";

/** Grows with its text up to this height, then scrolls. */
const MAX_HEIGHT_PX = 200;

const sendClasses =
  "flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-[10px] bg-night-900 text-white hover:bg-night-600 disabled:cursor-not-allowed";

/**
 * The message box. Enter sends and Shift+Enter starts a new line. While a
 * reply streams, the send button becomes a stop button. With no messages left
 * today the box is disabled and says why, rather than failing on send.
 */
export default function PlannerComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  streaming = false,
  sendDisabled = false,
  messagesLeft,
  limit,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (text: string) => void;
  onStop?: () => void;
  streaming?: boolean;
  /** Another chat is still replying; one reply streams at a time. */
  sendDisabled?: boolean;
  /** Null when unknown, e.g. for a guest. */
  messagesLeft: number | null;
  limit?: number;
  placeholder: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const outOfMessages = messagesLeft !== null && messagesLeft <= 0;
  const canSend = !streaming && !sendDisabled && !outOfMessages && value.trim().length > 0;

  useEffect(() => {
    const fit = () => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_HEIGHT_PX)}px`;
    };
    fit();
    // The padding changes at the sm breakpoint, so a rotated phone needs a refit.
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value]);

  function submit() {
    if (canSend) onSubmit(value);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: Enter that confirms an IME candidate is not a send.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
      <div className="flex items-end gap-2 rounded-2xl bg-white p-1.5 pl-[18px] text-night-900 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-neon-lavender lg:p-2.5 lg:pl-6">
        <label htmlFor="planner-composer" className="sr-only">
          Message the planner
        </label>
        <textarea
          id="planner-composer"
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={MAX_PROMPT_LENGTH}
          disabled={outOfMessages}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={outOfMessages ? "No messages left today. More at midnight." : placeholder}
          className="focus-ring-inherit min-w-0 flex-1 resize-none self-center bg-transparent text-[17px] leading-normal placeholder-[#5a4a86] disabled:cursor-not-allowed lg:text-lg"
        />
        {streaming ? (
          <button type="button" onClick={onStop} aria-label="Stop the reply" className={sendClasses}>
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button type="submit" aria-label="Send" disabled={!canSend} className={sendClasses}>
            <ArrowUp className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>
      {messagesLeft !== null && messagesLeft <= LOW_MESSAGES && limit !== undefined && (
        <p className="text-center text-[15px] text-haze-200">
          {messagesLeft} of {limit} messages left today
        </p>
      )}
    </form>
  );
}
