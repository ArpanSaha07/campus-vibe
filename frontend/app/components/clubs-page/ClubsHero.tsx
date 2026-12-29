import Image from "next/image";

export default function ClubsHero() {
  return (
    <section className="relative isolate mx-1 flex h-[250px] items-end overflow-hidden rounded-row bg-night-800 lg:mx-0 lg:h-[380px] lg:rounded-3xl">
      <Image
        src="/night/find-your-people.webp"
        alt=""
        width={1000}
        height={667}
        preload
        className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover lg:w-[820px]"
      />
      <div
        aria-hidden="true"
        className="photo-fade absolute inset-x-0 bottom-0 -z-10 h-3/4 lg:hidden"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 hidden bg-linear-to-r from-night-800 from-39% to-night-800/0 to-68% lg:block"
      />
      <div className="flex flex-col gap-3 p-4 lg:p-12">
        <h1 className="max-w-[640px] font-display text-4xl leading-[1.05] font-black lg:-ml-1 lg:text-[80px] lg:leading-none lg:tracking-[-0.02em]">
          Find your people
        </h1>
        <p className="hidden text-[21px] lg:block">
          Follow the clubs you like and keep up with their events.
        </p>
      </div>
    </section>
  );
}
