import Image from "next/image";

/**
 * The top of a conversation. On a phone it stays put, because the chats button
 * sits in the room on its left.
 */
export default function PlannerTitle() {
  return (
    <div className="sticky top-0 z-[5] -mx-4 flex items-center gap-3 bg-night-900 pt-4 pr-4 pb-3 pl-[60px] lg:static lg:mx-0 lg:gap-[18px] lg:p-0">
      <Image
        src="/night/disco-ball.svg"
        alt=""
        width={76}
        height={76}
        unoptimized
        className="h-14 w-14 flex-none lg:h-[76px] lg:w-[76px]"
      />
      <h1 className="font-display text-[25px] leading-[1.08] font-black lg:text-[28px] xl:text-4xl">
        Not sure what to do?
      </h1>
    </div>
  );
}
