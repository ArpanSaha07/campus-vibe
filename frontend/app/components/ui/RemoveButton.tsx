import { X } from 'lucide-react';

/** The corner control that clears a chosen file. */
export default function RemoveButton({
  onRemove,
  isDisabled,
  label,
  size = 'md',
}: {
  onRemove: () => void;
  isDisabled: boolean;
  label: string;
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      disabled={isDisabled}
      aria-label={label}
      className="absolute top-1.5 right-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-night-900 text-white transition-colors after:absolute after:-inset-1.5 after:content-[''] hover:bg-neon-red hover:text-night-900 disabled:opacity-50"
    >
      <X className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
    </button>
  );
}
