import { formatEventClock, pastDay } from "@/app/lib/event-zone";
import type { InstagramImportRun } from "@/app/types";

const RESULTS: Record<InstagramImportRun["status"], string> = {
  RUNNING: "Running",
  SUCCEEDED: "Done",
  PARTIAL: "Some accounts failed",
  FAILED: "Failed",
};

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** What a run says about itself, for the table and the phone's list alike. */
function wordRun(run: InstagramImportRun) {
  const at = new Date(run.startedAt);
  const running = run.status === "RUNNING";
  return {
    when: `${pastDay(at)}, ${formatEventClock(at)}`,
    who: run.handle ? `@${run.handle}` : run.trigger === "MANUAL" ? "An admin" : "Automatic",
    checked: plural(run.accountsRequested, "account"),
    read: `${plural(run.postsFetched, "post")}, ${plural(run.storiesFetched, "story", "stories")}`,
    added: running ? "…" : `${plural(run.eventsPublished, "new event")}`,
    drafted: !running && run.eventsDrafted > 0 ? `${plural(run.eventsDrafted, "draft")} to check` : null,
    // The rest were on the site already.
    found:
      !running && run.eventsFound > run.eventsPublished ? `of ${run.eventsFound} found` : null,
    result: RESULTS[run.status],
    bad: run.status === "FAILED" || run.status === "PARTIAL",
  };
}

/** The latest imports: a table on desktop, two lines each on a phone. */
export default function ImportRuns({ runs }: { runs: InstagramImportRun[] }) {
  return (
    <div className="rounded-card bg-night-800 px-4 py-1.5 lg:px-7 lg:py-2.5">
      <ul aria-label="Recent imports" className="divide-y divide-night-500 lg:hidden">
        {runs.map((run) => {
          const { when, who, checked, read, added, drafted, result, bad } = wordRun(run);
          return (
            <li key={run.id} className="py-3.5">
              <p className="flex justify-between gap-4 font-semibold">
                <span>{when}</span>
                <span className={`text-right ${bad ? "text-neon-red" : ""}`}>
                  {bad || run.status === "RUNNING" ? result : added}
                </span>
              </p>
              <p className="mt-0.5 text-[15px] text-haze-200">
                {who}, {checked}, {read}
                {bad && `, ${added}`}
                {drafted && `, ${drafted}`}
              </p>
              {run.error && <p className="mt-0.5 text-[15px] text-haze-200 [overflow-wrap:anywhere]">{run.error}</p>}
            </li>
          );
        })}
      </ul>

      <table className="w-full text-left max-lg:hidden">
        <caption className="sr-only">Recent imports</caption>
        <thead>
          <tr className="border-b border-night-500">
            {["When", "Who", "Checked", "Added", "Result"].map((heading) => (
              <th key={heading} scope="col" className="py-4 pr-4 font-semibold text-haze-200">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-night-500 align-top text-[17px]">
          {runs.map((run) => {
            const { when, who, checked, read, added, drafted, found, result, bad } = wordRun(run);
            return (
              <tr key={run.id}>
                <th scope="row" className="py-3.5 pr-4 font-semibold">
                  {when}
                </th>
                <td className="py-3.5 pr-4 [overflow-wrap:anywhere]">{who}</td>
                <td className="py-3.5 pr-4">
                  {checked}
                  <span className="block text-[15px] text-haze-200">{read}</span>
                </td>
                <td className="py-3.5 pr-4">
                  {added}
                  {drafted && <span className="block text-[15px]">{drafted}</span>}
                  {found && <span className="block text-[15px] text-haze-200">{found}</span>}
                </td>
                <td className={`max-w-[320px] py-3.5 ${bad ? "text-neon-red" : ""}`}>
                  {result}
                  {run.error && (
                    <span className="block text-[15px] text-haze-200 [overflow-wrap:anywhere]">
                      {run.error}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
