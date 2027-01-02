import { useEffect, useState } from "react";

/** The longest a browser timer can wait, about 24 days. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Now, and again as each of these moments passes, so a page left open stays true. */
export function useNowPast(...moments: (Date | null | undefined)[]): Date {
  const [now, setNow] = useState(() => new Date());
  const next = Math.min(
    ...moments.map((at) => at?.getTime() ?? Infinity).filter((at) => at > now.getTime()),
  );
  useEffect(() => {
    if (next === Infinity) return;
    const wait = Math.min(Math.max(next - Date.now(), 0), MAX_TIMER_MS);
    const timer = setTimeout(() => setNow(new Date()), wait);
    return () => clearTimeout(timer);
  }, [next, now]);
  return now;
}
