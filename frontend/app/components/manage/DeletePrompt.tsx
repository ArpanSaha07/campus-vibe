import Button from "@/app/components/ui/Button";

const buttonClasses = "max-lg:flex-1 max-lg:px-2!";

/** Asks once, in the row's own place, before something goes for good. */
export default function DeletePrompt({
  title,
  question,
  error,
  choices,
  deleting,
  onKeep,
}: {
  /** What would be deleted, for screen readers. */
  title: string;
  question: string;
  error: string;
  choices: { label: string; onChoose: () => void }[];
  deleting: boolean;
  onKeep: () => void;
}) {
  return (
    <div role="group" aria-label={`Delete ${title}`} className="w-full lg:w-auto">
      <p role="alert" className="mb-2 font-semibold lg:max-w-[260px]">
        {error ? <span className="text-neon-red">{error}</span> : question}
      </p>
      <div className="flex flex-wrap gap-2 lg:max-w-[340px]">
        {choices.map(({ label, onChoose }) => (
          <Button key={label} tone="danger" onClick={onChoose} disabled={deleting} className={buttonClasses}>
            {deleting ? "Deleting…" : label}
          </Button>
        ))}
        <Button tone="white" onClick={onKeep} disabled={deleting} className={buttonClasses}>
          Keep it
        </Button>
      </div>
    </div>
  );
}
