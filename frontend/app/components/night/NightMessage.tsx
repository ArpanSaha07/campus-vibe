import type { ReactNode } from "react";

/** An empty, missing or failed state: what happened, then one way on. */
export default function NightMessage({
  title,
  body,
  action,
  headingLevel: Heading = "h2",
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  headingLevel?: "h1" | "h2" | "h3";
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[18px] bg-night-800 px-6 py-12 text-center">
      <Heading className="font-neon text-xl leading-tight font-bold text-balance lg:text-2xl">
        {title}
      </Heading>
      {body && <p className="max-w-md text-[17px] text-haze-100">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
