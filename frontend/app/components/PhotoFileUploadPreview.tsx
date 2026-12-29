'use client';

import { Upload, X } from 'lucide-react';
import Image from 'next/image';
import { LogoPreviewProps, ImageGalleryProps } from '@/app/types';

/**
 * The file-picker surfaces shared by the club forms.
 *
 * The empty state is a `button` rather than a `div` with an onClick so it can
 * be reached by keyboard at all.
 *
 * `ImageGallery` is not rendered by the create form — banner photos moved to
 * the club editor. It stays here because that editor is the next thing to want
 * it (BUG-043) and `POST /clubs/{id}/images` has always been reachable.
 */

export const dropzoneClasses =
  'w-full cursor-pointer rounded-card border-2 border-dashed border-night-500 bg-night-700 p-8 text-center transition-colors hover:border-neon-lavender hover:bg-night-600 disabled:cursor-not-allowed disabled:opacity-50';

/** The corner control that clears a chosen file. */
function RemoveButton({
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

export function LogoPreview({
  logoPreview,
  onRemove,
  onUploadClick,
  isDisabled = false,
}: LogoPreviewProps) {
  if (!logoPreview) {
    return (
      <button
        type="button"
        onClick={onUploadClick}
        disabled={isDisabled}
        className={dropzoneClasses}
      >
        <Upload className="mx-auto mb-2 h-8 w-8 text-neon-lavender" aria-hidden="true" />
        <p className="text-base font-semibold text-white">Add a logo</p>
        <p className="mt-1 text-sm text-haze-200">PNG or JPG, up to 5 MB</p>
      </button>
    );
  }

  return (
    <div className="relative h-32 w-32 overflow-hidden rounded-card bg-night-700">
      <Image src={logoPreview} alt="Logo preview" fill className="object-cover" />
      <RemoveButton onRemove={onRemove} isDisabled={isDisabled} label="Remove logo" />
    </div>
  );
}

export function ImageGallery({
  imagePreviews,
  imageCount,
  maxImages,
  onRemove,
  onUploadClick,
  isDisabled = false,
}: ImageGalleryProps) {
  if (imagePreviews.length === 0) {
    return (
      <button
        type="button"
        onClick={onUploadClick}
        disabled={isDisabled}
        className={dropzoneClasses}
      >
        <Upload className="mx-auto mb-2 h-8 w-8 text-neon-lavender" aria-hidden="true" />
        <p className="text-base font-semibold text-white">Add photos</p>
        <p className="mt-1 text-sm text-haze-200">PNG or JPG, up to 5 MB each</p>
      </button>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-4">
      {imagePreviews.map((preview, index) => (
        <div
          key={index}
          className="relative h-24 w-24 overflow-hidden rounded-xl bg-night-700"
        >
          <Image src={preview} alt={`Photo ${index + 1}`} fill className="object-cover" />
          <RemoveButton
            onRemove={() => onRemove(index)}
            isDisabled={isDisabled}
            label={`Remove photo ${index + 1}`}
            size="sm"
          />
        </div>
      ))}
      {imageCount < maxImages && (
        <button
          type="button"
          onClick={onUploadClick}
          disabled={isDisabled}
          aria-label="Add another photo"
          className="flex h-24 w-24 items-center justify-center rounded-xl border-2 border-dashed border-night-500 bg-night-700 transition-colors hover:border-neon-lavender hover:bg-night-600 disabled:opacity-50"
        >
          <Upload className="h-5 w-5 text-neon-lavender" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
