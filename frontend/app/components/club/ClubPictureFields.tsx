import { ImagePlus } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { RemoveButton } from "@/app/components/PhotoFileUploadPreview";
import Button from "@/app/components/ui/Button";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { ACCEPTED_IMAGE_TYPES } from "@/app/lib/validators/clubValidator";

const ACCEPT = ACCEPTED_IMAGE_TYPES.join(",");

interface FieldProps {
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled: boolean;
  error?: string;
}

export function LogoField({
  name,
  preview,
  onPick,
  onRemove,
  disabled,
  error,
}: FieldProps & { name: string; preview: string | null; onRemove: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="flex items-center gap-[18px]">
        <div className="relative flex-none">
          <InitialsTile
            name={name.trim() || "Your club"}
            image={preview ?? undefined}
            className="h-24 w-24 rounded-card! text-[32px]"
          />
          {preview && (
            <RemoveButton onRemove={onRemove} isDisabled={disabled} label="Remove logo" size="sm" />
          )}
        </div>
        <div className="flex flex-col items-start gap-2">
          <Button tone="ghost" onClick={() => input.current?.click()} disabled={disabled}>
            <ImagePlus className="h-5 w-5" aria-hidden="true" />
            {preview ? "Change the logo" : "Upload a logo"}
          </Button>
          {!preview && <p className="text-sm text-haze-200">Until then, the initials stand in.</p>}
        </div>
      </div>
      {/* Behind the button above, which is what people reach. */}
      <input
        ref={input}
        type="file"
        aria-label="Logo file"
        accept={ACCEPT}
        onChange={onPick}
        disabled={disabled}
        className="hidden"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-neon-red">
          {error}
        </p>
      )}
    </div>
  );
}

export function PhotosField({
  previews,
  max,
  onPick,
  onRemove,
  disabled,
  error,
}: FieldProps & { previews: string[]; max: number; onRemove: (index: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {previews.map((src, index) => (
          <li
            key={`${index}-${src.length}`}
            className="relative aspect-[3/2] overflow-hidden rounded-card bg-night-700"
          >
            <Image src={src} alt={`Photo ${index + 1}`} fill className="object-cover" />
            <RemoveButton
              onRemove={() => onRemove(index)}
              isDisabled={disabled}
              label={`Remove photo ${index + 1}`}
              size="sm"
            />
          </li>
        ))}
        {previews.length < max && (
          <li>
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={disabled}
              className="flex aspect-[3/2] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-neon-lavender font-semibold hover:bg-night-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              Add photos
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        multiple
        aria-label="Photo files"
        accept={ACCEPT}
        onChange={onPick}
        disabled={disabled}
        className="hidden"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-neon-red">
          {error}
        </p>
      )}
    </div>
  );
}
