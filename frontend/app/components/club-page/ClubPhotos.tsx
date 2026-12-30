import Image from "next/image";
import SectionTitle from "@/app/components/ui/SectionTitle";

/**
 * How much of the three columns a photo takes, so any number of them fills the
 * grid. Five or more leave the last four of the first block at one cell each.
 */
function span(index: number, count: number): string {
  if (count === 1) return "lg:col-span-3 lg:row-span-2";
  if (index === 0) return "lg:row-span-2";
  if (count === 2) return "lg:col-span-2 lg:row-span-2";
  if (count === 3 || (count === 4 && index === 3)) return "lg:col-span-2";
  return "";
}

/** A mosaic on desktop, a sideways row on a phone. */
export default function ClubPhotos({ photos, name }: { photos: string[]; name: string }) {
  if (photos.length === 0) return null;

  return (
    <section aria-labelledby="photos-title" className="flex flex-col gap-3.5 lg:gap-6">
      <div className="px-4 lg:px-0">
        <SectionTitle id="photos-title">Photos</SectionTitle>
      </div>
      <ul className="scrollbar-none flex gap-1.5 overflow-x-auto px-4 lg:grid lg:auto-rows-[230px] lg:grid-cols-[1.4fr_1fr_1fr] lg:gap-2 lg:px-0">
        {photos.map((src, index) => (
          // Two photos can share a URL, so the index keeps the key unique.
          <li
            key={`${index}-${src}`}
            className={`relative h-[200px] flex-none overflow-hidden rounded-card bg-night-700 lg:h-auto lg:w-auto ${
              photos.length === 1 ? "w-full" : "w-[266px]"
            } ${span(index, photos.length)}`}
          >
            <Image
              src={src}
              alt={`${name} photo ${index + 1}`}
              fill
              sizes={
                photos.length === 1
                  ? "(max-width: 1440px) 100vw, 1344px"
                  : "(max-width: 1023px) 266px, 780px"
              }
              className="object-cover"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
