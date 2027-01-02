"use client";

import { X } from "lucide-react";
import { createPortal } from "react-dom";
import RegistrationPanel from "@/app/components/event/RegistrationPanel";
import EventDetails from "@/app/components/event-page/EventDetails";
import EventFacts from "@/app/components/event-page/EventFacts";
import EventHero from "@/app/components/event-page/EventHero";
import EventLocation from "@/app/components/event-page/EventLocation";
import EventPhotos from "@/app/components/event-page/EventPhotos";
import EventTags from "@/app/components/event-page/EventTags";
import GoodToKnow from "@/app/components/event-page/GoodToKnow";
import { useDialog } from "@/app/hooks/useDialog";
import type { EventInstance } from "@/app/types";

/** The event page made from the form, over the form. Nothing is saved. */
export default function EventPagePreview({
  event,
  tags,
  onClose,
}: {
  event: EventInstance;
  tags: string[];
  onClose: () => void;
}) {
  const ref = useDialog(true, onClose);
  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Preview of the event page"
      className="fixed inset-0 z-[90] overflow-y-auto bg-night-900 text-white"
    >
      <div className="sticky top-0 z-20 flex min-h-16 items-center gap-3 bg-night-950 px-4 lg:px-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the preview"
          className="-ml-2.5 flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl hover:bg-night-600"
        >
          <X className="h-[22px] w-[22px]" aria-hidden="true" />
        </button>
        <p className="font-display text-lg leading-tight font-bold">Preview</p>
        <p className="ml-auto text-right text-sm text-haze-200 lg:text-base">Not published yet.</p>
      </div>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pt-4 lg:pb-24">
        <EventHero event={event} imported={false} preview />
        <EventFacts event={event} />
        <div className="flex max-w-[900px] flex-col gap-9 px-4 pt-9 lg:gap-12 lg:px-0 lg:pt-16">
          <RegistrationPanel event={event} className="rounded-card bg-night-800 p-5 lg:p-6" />
          <EventDetails text={event.details} />
          <GoodToKnow notes={event.goodToKnow ?? []} />
          <EventLocation location={event.location} />
          <EventPhotos images={event.images} title={event.title} />
          <EventTags tags={tags} preview />
        </div>
      </div>
    </div>,
    document.body,
  );
}
