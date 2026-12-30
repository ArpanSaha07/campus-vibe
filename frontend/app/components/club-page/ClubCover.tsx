import Image from "next/image";
import FloorTiles from "@/app/components/ui/FloorTiles";

/** The photo behind a club's name, or a lit dance floor. Fills an isolated parent. */
export default function ClubCover({
  photo,
  sizes,
  preload = false,
}: {
  photo?: string;
  sizes: string;
  preload?: boolean;
}) {
  return (
    <div className="absolute inset-0 -z-10">
      {photo ? (
        <Image src={photo} alt="" fill preload={preload} sizes={sizes} className="object-cover" />
      ) : (
        <FloorTiles />
      )}
      <div aria-hidden="true" className="photo-fade absolute inset-x-0 bottom-0 h-[85%]" />
    </div>
  );
}
