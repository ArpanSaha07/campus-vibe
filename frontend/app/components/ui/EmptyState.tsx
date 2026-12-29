import type { ReactNode } from "react";

/** An empty, missing or failed state: what happened, then one way on. */
export default function EmptyState({
  title,
  body,
  action,
  icon,
  headingLevel: Heading = "h2",
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  icon?: ReactNode;
  headingLevel?: "h1" | "h2" | "h3";
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-night-800 px-6 py-12 text-center">
      {icon && (
        <span className="mb-1 flex h-16 w-16 items-center justify-center rounded-card bg-night-600 text-neon-lavender">
          {icon}
        </span>
      )}
      <Heading className="font-display text-xl leading-tight font-bold text-balance lg:text-2xl">
        {title}
      </Heading>
      {body && <p className="max-w-md text-[17px] text-haze-100">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
