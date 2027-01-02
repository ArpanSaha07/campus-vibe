import Image from "next/image";
import SectionTitle from "@/app/components/ui/SectionTitle";

/**
 * Every photo but the first, which is the banner. Two columns on desktop, where
 * an odd one out leads at full width, and a sideways row on a phone.
 */
export default function EventPhotos({ images, title }: { images: string[]; title: string }) {
  const photos = images.slice(1);
  if (photos.length === 0) return null;
  const alone = photos.length === 1;

  return (
    <section aria-labelledby="photos-title" className="flex flex-col gap-3.5 lg:gap-5">
      <SectionTitle id="photos-title">Photos</SectionTitle>
      <ul className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-2 lg:px-0">
        {photos.map((src, index) => {
          const wide = index === 0 && photos.length % 2 === 1;
          return (
            // Two photos can share a URL, so the index keeps the key unique.
            <li
              key={`${index}-${src}`}
              className={`relative h-[200px] flex-none overflow-hidden rounded-card bg-night-700 lg:w-auto ${
                alone ? "w-full" : "w-[266px]"
              } ${wide ? "lg:col-span-2 lg:h-[400px]" : "lg:h-[260px]"}`}
            >
              <Image
                src={src}
                alt={`${title} photo ${index + 1}`}
                fill
                sizes={`(max-width: 1023px) ${alone ? "100vw" : "266px"}, ${wide ? "900px" : "450px"}`}
                className="object-cover"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
