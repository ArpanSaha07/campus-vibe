import { X } from "lucide-react";
import Image from "next/image";
import { LIT, type Hue } from "@/app/lib/hues";

const tile = "flex flex-1 items-center justify-center rounded-control";

/** A strip of dance floor with one tile lit: what the person was reaching for. */
export default function AuthTiles({
  lit,
  onClose,
}: {
  /** A club's initials in its colour. The disco ball when nothing was asked for. */
  lit?: { label: string; hue: Hue };
  onClose: () => void;
}) {
  return (
    <div className="flex h-16 flex-none gap-1.5 lg:h-[84px]">
      <span className={`${tile} bg-night-700`} />
      <span className={`${tile} bg-night-600`} />
      <span
        aria-hidden="true"
        className={`${tile} font-display text-2xl font-black text-night-900 lg:text-[28px] ${
          lit ? `${LIT[lit.hue]} shadow-[0_0_28px_rgb(255_255_255/0.28)]` : "bg-night-600"
        }`}
      >
        {lit ? (
          lit.label
        ) : (
          <Image src="/night/disco-ball.svg" alt="" width={56} height={56} unoptimized />
        )}
      </span>
      <span className={`${tile} bg-night-600`} />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className={`${tile} cursor-pointer bg-night-500 text-white hover:bg-night-600`}
      >
        <X className="h-[22px] w-[22px]" aria-hidden="true" />
      </button>
    </div>
  );
}
