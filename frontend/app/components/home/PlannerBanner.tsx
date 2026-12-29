"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import { useSignedInAction } from "@/app/hooks/useSignedInAction";
import { useAuth } from "@/app/lib/auth-context";
import { BANNER_STARTERS, MAX_PROMPT_LENGTH, PLANNER_PROMPT_KEY } from "@/app/lib/planner";

/**
 * Desktop only: the way into the AI planner. On a phone that is the disco ball
 * in the tab bar. A guest signs up first and lands in the planner with the
 * question already asked; if they close the prompt instead, it is kept.
 */
export default function PlannerBanner() {
  const [prompt, setPrompt] = useState("");
  const { loading } = useAuth();
  const runSignedIn = useSignedInAction();
  const router = useRouter();

  useEffect(() => {
    const stashed = sessionStorage.getItem(PLANNER_PROMPT_KEY);
    if (stashed) setPrompt(stashed);
  }, []);

  function plan(text: string) {
    const question = text.trim();
    if (loading) return;
    if (!question) return router.push("/planner");
    sessionStorage.setItem(PLANNER_PROMPT_KEY, question);
    runSignedIn("Sign up to plan your night", () => {
      sessionStorage.removeItem(PLANNER_PROMPT_KEY);
      router.push(`/planner?prompt=${encodeURIComponent(question)}`);
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    plan(prompt);
  }

  return (
    <section
      aria-labelledby="planner-title"
      className="mt-20 hidden min-h-[330px] items-center gap-14 rounded-3xl bg-neon-lavender px-14 py-10 text-night-900 lg:flex"
    >
      <Image
        src="/night/disco-ball.svg"
        alt=""
        width={210}
        height={210}
        unoptimized
        className="flex-none"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-[22px]">
        <h2 id="planner-title" className="font-neon text-[40px] leading-[1.08] font-black">
          Not sure what to do?
          <br />
          Give the planner a spin.
        </h2>
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 rounded-2xl bg-white p-2 pl-6 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-night-900"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={MAX_PROMPT_LENGTH}
            aria-label="Tell the planner what you are up for"
            placeholder="Free Friday after 6, under $15, with my roommate"
            className="focus-ring-inherit h-[52px] min-w-0 flex-1 bg-transparent text-lg placeholder-[#5a4a86]"
          />
          <button type="submit" className={nightButtonClasses("midnight", "md", "h-[52px] px-7")}>
            Plan my night
          </button>
        </form>
        <ul className="flex flex-wrap gap-2.5">
          {BANNER_STARTERS.map(({ label, prompt: question }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => plan(question)}
                className={nightButtonClasses("midnight", "sm", "font-semibold")}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
