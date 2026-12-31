"use client";

import { useRef } from "react";
import Image from "next/image";
import { ImagePlus } from "lucide-react";
import { RemoveButton } from "@/app/components/PhotoFileUploadPreview";
import { ACCEPTED_IMAGE_TYPES } from "@/app/lib/validators/clubValidator";

export interface FormPhoto {
  key: string;
  src: string;
  onRemove: () => void;
  /** Absent when this one cannot be the banner yet. */
  onMakeBanner?: () => void;
}

/** The banner large, the others under it, and room to add more. */
export default function EventPhotosField({
  photos,
  max,
  onPick,
  disabled,
  error,
}: {
  photos: FormPhoto[];
  max: number;
  onPick: (event: React.ChangeEvent<HTMLInputElement>) => void;
  disabled: boolean;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.map((photo, index) => (
          <li
            key={photo.key}
            className={`relative overflow-hidden rounded-card bg-night-700 ${
              index === 0 ? "col-span-full h-[210px] lg:h-80" : "aspect-[3/2]"
            }`}
          >
            <Image
              src={photo.src}
              alt={index === 0 ? "Banner photo" : `Photo ${index + 1}`}
              fill
              sizes={index === 0 ? "(max-width: 1023px) 100vw, 800px" : "300px"}
              className="object-cover"
            />
            {index === 0 ? (
              <span className="absolute top-3 left-3 flex h-[34px] items-center rounded-lg bg-neon-yellow px-3 text-sm font-bold text-night-900">
                Banner
              </span>
            ) : (
              photo.onMakeBanner && (
                <button
                  type="button"
                  onClick={photo.onMakeBanner}
                  disabled={disabled}
                  aria-label={`Make photo ${index + 1} the banner`}
                  className="absolute bottom-2 left-2 flex h-9 cursor-pointer items-center rounded-lg bg-night-900 px-3 text-sm font-semibold after:absolute after:-inset-1 after:content-[''] hover:bg-night-600 disabled:opacity-50"
                >
                  Make banner
                </button>
              )
            )}
            <RemoveButton
              onRemove={photo.onRemove}
              isDisabled={disabled}
              label={index === 0 ? "Remove the banner" : `Remove photo ${index + 1}`}
              size="sm"
            />
          </li>
        ))}
        {photos.length < max && (
          <li>
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={disabled}
              className="flex aspect-[3/2] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-night-400 font-semibold hover:bg-night-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              Add photos
            </button>
          </li>
        )}
      </ul>
      {/* Behind the button above, which is what people reach. */}
      <input
        ref={input}
        type="file"
        multiple
        aria-label="Photo files"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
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
