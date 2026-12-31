import { Plus } from "lucide-react";
import type { ReactNode } from "react";

/** Opens an optional field, so the form asks for it only when there is something to say. */
export default function AddButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-11 cursor-pointer items-center gap-[7px] rounded-control border-[1.5px] border-dashed border-night-400 pr-4 pl-3 font-semibold hover:bg-night-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
      {children}
    </button>
  );
}
