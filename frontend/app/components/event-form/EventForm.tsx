"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Eye, MapPin } from "lucide-react";
import AddButton from "@/app/components/ui/AddButton";
import DeleteEvent from "@/app/components/event-form/DeleteEvent";
import EventCardPreview from "@/app/components/event-form/EventCardPreview";
import EventDateTimeField from "@/app/components/event-form/EventDateTimeField";
import EventFormatPicker from "@/app/components/event-form/EventFormatPicker";
import EventPagePreview from "@/app/components/event-form/EventPagePreview";
import EditablePhotos from "@/app/components/ui/EditablePhotos";
import GoodToKnowFields from "@/app/components/event-form/GoodToKnowFields";
import InterestPicker from "@/app/components/profile/edit/InterestPicker";
import Button from "@/app/components/ui/Button";
import FilterChip from "@/app/components/ui/FilterChip";
import FormField, {
  IconInput,
  inputClasses,
  selectClasses,
  textareaClasses,
} from "@/app/components/ui/FormField";
import FormSection from "@/app/components/ui/FormSection";
import InitialsTile from "@/app/components/ui/InitialsTile";
import PreviewForm from "@/app/components/ui/PreviewForm";
import Toast from "@/app/components/ui/Toast";
import { useEventFormats } from "@/app/hooks/useEventFormats";
import { useFormPhotos } from "@/app/hooks/useFormPhotos";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";
import { toEventInstance } from "@/app/lib/adapters";
import { revalidateEvents } from "@/app/lib/actions/revalidate";
import { dayFromKey } from "@/app/lib/agenda";
import { eventPath } from "@/app/lib/event-path";
import { parseApiError } from "@/app/lib/auth-errors";
import {
  MAX_EVENT_PHOTOS,
  createEvent,
  deleteEventImage,
  setEventBanner,
  updateEvent,
  uploadEventImages,
} from "@/app/lib/event";
import {
  MAX_TAGS,
  defaultEnd,
  eventFormValues,
  previewEvent,
  toEventFields,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from "@/app/lib/event-form";
import { addDays, campusToday } from "@/app/lib/my-events";
import type { ApiEvent, ManagedClub } from "@/app/types";

/** The longest an event may run, as `EventService.MAX_EVENT_LENGTH` has it. */
const MAX_DAYS = 14;

type Detail = "room" | "address" | "directions" | "spots";
const PLACE_DETAILS: { key: Exclude<Detail, "spots">; label: string; hint?: string; max: number }[] = [
  { key: "room", label: "Room or floor", max: 100 },
  { key: "address", label: "Street address", hint: "The event page adds a map link.", max: 200 },
  {
    key: "directions",
    label: "How to find it",
    hint: "Like: side door, next to the skating rink.",
    max: 300,
  },
];

/** None, rather than the stand-in photo the adapter gives an event without one. */
const storedPhotos = (event: ApiEvent) =>
  event.images.length > 0 ? toEventInstance(event).images : [];

/**
 * Creating an event, and editing one. One form for both, so the fields cannot
 * drift apart. With `event` it edits, and the club is shown rather than chosen:
 * an event cannot change clubs (D-10).
 *
 * Optional details hide behind a button each, and a saved one shows at once.
 */
export default function EventForm({
  clubs,
  initialClub = "",
  event,
}: {
  /** The clubs to choose from. For an edit, the event's own. */
  clubs: Pick<ManagedClub, "clubId" | "clubName" | "logo">[];
  initialClub?: string;
  /** The event as the API holds it. */
  event?: ApiEvent;
}) {
  const router = useRouter();
  const [values, setValues] = useState(() => eventFormValues(event, initialClub));
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [opened, setOpened] = useState<Detail[]>([]);
  /** Until someone picks an end, it follows the start. */
  const [endPicked, setEndPicked] = useState(event !== undefined);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /** Set when the event saved but its photos did not: it must not be created twice. */
  /** The event's page, once it saved but its photos did not. */
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [now] = useState(() => new Date());
  const { photos, pick, busy, error: photoError, files, hasStored } = useFormPhotos({
    initial: event ? storedPhotos(event) : [],
    max: MAX_EVENT_PHOTOS,
    owner: "An event",
    changeStored: async (action, index) =>
      storedPhotos(
        await (action === "banner" ? setEventBanner : deleteEventImage)(String(event?.id), index),
      ),
    revalidate: revalidateEvents,
  });
  const { formats } = useEventFormats();
  const { interests } = useInterestCatalogue();

  const formRef = useRef<HTMLFormElement | null>(null);
  const [refusals, setRefusals] = useState(0);
  // The button is a long way from the fields, so go to the first one that is
  // wrong. In an effect, because the messages have to be there first.
  useEffect(() => {
    if (refusals === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-error]')
      ?.focus();
  }, [refusals]);

  function set(change: Partial<EventFormValues>) {
    setValues((prev) => ({ ...prev, ...change }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(change) as (keyof EventFormValues)[]) delete next[key];
      return next;
    });
  }

  function setStart(startDay: string, startTime: string) {
    const end = endPicked ? null : defaultEnd(startDay, startTime);
    set({ startDay, startTime, ...(end?.endDay ? end : null) });
  }

  const shows = (key: Detail) => opened.includes(key) || (event !== undefined && values[key] !== "");
  const open = (key: Detail) => setOpened((prev) => [...prev, key]);

  const club = clubs.find(({ clubId }) => clubId === values.clubId);
  const preview = previewEvent(
    values,
    event?.organizerName ?? club?.clubName ?? "",
    photos.map(({ src }) => src),
    now,
  );
  const labels = (slugs: string[], list: { slug: string; label: string }[] | null) =>
    slugs.map((slug) => list?.find((entry) => entry.slug === slug)?.label ?? slug);

  const disabled = saving || savedPath !== null;
  const startDate = dayFromKey(values.startDay);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (disabled || busy) return;
    formRef.current = e.currentTarget;

    const found = validateEventForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setRefusals((count) => count + 1);
      return;
    }

    setSaving(true);
    setFailure(null);
    let eventId: string;
    let path: string;
    try {
      const fields = toEventFields(values);
      const saved = event
        ? await updateEvent(String(event.id), fields)
        : await createEvent({ ...fields, organizerId: values.clubId });
      eventId = saved.eventId;
      path = eventPath(saved);
    } catch (err) {
      setFailure(parseApiError(err, "That didn't save. Try again in a moment."));
      setSaving(false);
      return;
    }

    let photosFailed = "";
    if (files.length > 0) {
      try {
        await uploadEventImages(eventId, files);
      } catch (err) {
        photosFailed = parseApiError(err, "The upload was refused.");
      }
    }

    // Past the writes, never inside their try (BUG-045), and caught on its own
    // (BUG-047): a failed revalidation is a stale list, not a failed save.
    try {
      await revalidateEvents();
    } catch {
      // The pages catch up within five minutes.
    }

    if (photosFailed) {
      setSaving(false);
      setSavedPath(path);
      setFailure(`The event saved, but the photos didn't upload. ${photosFailed}`);
      return;
    }
    router.push(path);
  }

  const submitLabel = event
    ? saving
      ? "Saving…"
      : "Save changes"
    : saving
      ? "Creating…"
      : "Create event";
  const manageEvents = `/manage/${values.clubId}/events`;

  const secondClasses = "min-h-14! px-4! lg:min-h-[50px]!";
  const actions: ReactNode = (
    <>
      {savedPath ? (
        <Button size="lg" href={savedPath} className="flex-1">
          Go to the event
        </Button>
      ) : (
        <Button type="submit" size="lg" disabled={saving || busy} className="flex-1 px-4!">
          {submitLabel}
        </Button>
      )}
      {event ? (
        // In a new tab, so nothing typed here is lost.
        <Button
          tone="ghost"
          href={eventPath({ slug: event.slug, eventId: String(event.id) })}
          external
          className={secondClasses}
        >
          <Eye className="h-5 w-5" aria-hidden="true" />
          <span>
            View<span className="max-lg:sr-only"> event</span>
          </span>
        </Button>
      ) : (
        <Button tone="ghost" onClick={() => setPreviewing(true)} className={secondClasses}>
          <Eye className="h-5 w-5" aria-hidden="true" />
          <span>
            Preview<span className="max-lg:sr-only"> page</span>
          </span>
        </Button>
      )}
    </>
  );

  return (
    <>
      <PreviewForm
        title={event ? "Edit event" : "Create an event"}
        backTo={values.clubId ? manageEvents : "/manage"}
        onSubmit={submit}
        preview={
          <EventCardPreview event={preview} timed={Boolean(values.startDay && values.startTime)} />
        }
        actions={actions}
        after={
          event && (
            <DeleteEvent eventId={String(event.id)} onDeleted={() => router.push(manageEvents)} />
          )
        }
      >
        <FormSection title="The basics">
          {event ? (
            <div className="flex items-center gap-3 text-[17px] font-bold">
              <InitialsTile name={event.organizerName} image={club?.logo} className="h-12 w-12 text-base" />
              {event.organizerName}
            </div>
          ) : (
            <FormField label="Club" htmlFor="club" required="star" error={errors.clubId}>
              <div className="relative">
                {club && (
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
                    <InitialsTile name={club.clubName} image={club.logo} className="h-8 w-8 rounded-lg! text-xs" />
                  </span>
                )}
                <select
                  id="club"
                  value={values.clubId}
                  onChange={(e) => set({ clubId: e.target.value })}
                  disabled={disabled}
                  aria-required="true"
                  aria-invalid={Boolean(errors.clubId)}
                  className={`${selectClasses} ${club ? "pl-14" : ""} font-semibold`}
                >
                  <option value="">Select a club</option>
                  {clubs.map(({ clubId, clubName }) => (
                    <option key={clubId} value={clubId}>
                      {clubName}
                    </option>
                  ))}
                </select>
              </div>
            </FormField>
          )}
          <FormField label="Title" htmlFor="title" required="star" error={errors.title}>
            <input
              id="title"
              type="text"
              value={values.title}
              onChange={(e) => set({ title: e.target.value })}
              maxLength={140}
              autoComplete="off"
              disabled={disabled}
              aria-required="true"
              aria-invalid={Boolean(errors.title)}
              className={`${inputClasses} min-h-14 text-lg! font-semibold`}
            />
          </FormField>
          <FormField
            label="Description"
            htmlFor="description"
            required="star"
            error={errors.description}
            hint="What happens, who it is for, and why come."
          >
            <textarea
              id="description"
              rows={4}
              value={values.description}
              onChange={(e) => set({ description: e.target.value })}
              disabled={disabled}
              aria-required="true"
              aria-invalid={Boolean(errors.description)}
              className={textareaClasses}
            />
          </FormField>
        </FormSection>

        <FormSection
          title="Photos"
          description={`Up to ${MAX_EVENT_PHOTOS}. The first one is the banner.${
            hasStored ? " Changes to photos already here save at once." : ""
          }`}
        >
          <EditablePhotos
            photos={photos}
            max={MAX_EVENT_PHOTOS}
            onPick={pick}
            disabled={disabled || busy}
            error={photoError}
          />
        </FormSection>

        <FormSection title="When">
          <div>
            <div className="grid gap-5 xl:grid-cols-2">
              <EventDateTimeField
                id="starts"
                label="Starts"
                day={values.startDay}
                time={values.startTime}
                onChange={setStart}
                min={event ? null : campusToday()}
                error={errors.startDay}
                disabled={disabled}
              />
              <EventDateTimeField
                id="ends"
                label="Ends"
                day={values.endDay}
                time={values.endTime}
                onChange={(endDay, endTime) => {
                  setEndPicked(true);
                  set({ endDay, endTime });
                }}
                min={startDate}
                max={startDate && addDays(startDate, MAX_DAYS)}
                error={errors.endDay}
                disabled={disabled}
              />
            </div>
            <p className="mt-3 text-sm text-haze-200">Montreal time</p>
          </div>
        </FormSection>

        <FormSection title="Where">
          <FormField label="Place" htmlFor="place" required="star" error={errors.place}>
            <IconInput
              Icon={MapPin}
              id="place"
              type="text"
              value={values.place}
              onChange={(e) => set({ place: e.target.value })}
              maxLength={200}
              disabled={disabled}
              aria-required="true"
              aria-invalid={Boolean(errors.place)}
            />
          </FormField>
          {PLACE_DETAILS.filter(({ key }) => shows(key)).map(({ key, label, hint, max }) => (
            <FormField key={key} label={label} htmlFor={key} optional hint={hint}>
              <input
                id={key}
                type="text"
                value={values[key]}
                onChange={(e) => set({ [key]: e.target.value })}
                maxLength={max}
                autoFocus={opened.includes(key)}
                disabled={disabled}
                className={inputClasses}
              />
            </FormField>
          ))}
          {PLACE_DETAILS.some(({ key }) => !shows(key)) && (
            <div className="flex flex-wrap gap-2">
              {PLACE_DETAILS.filter(({ key }) => !shows(key)).map(({ key, label }) => (
                <AddButton key={key} onClick={() => open(key)} disabled={disabled}>
                  {label}
                </AddButton>
              ))}
            </div>
          )}
        </FormSection>

        <FormSection title="Price and spots">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Free or paid" className="flex gap-2">
                <FilterChip
                  selected={values.pricing === "free"}
                  onClick={() => set({ pricing: "free", price: "", ticketUrl: "" })}
                  disabled={disabled}
                >
                  Free
                </FilterChip>
                <FilterChip
                  selected={values.pricing === "paid"}
                  onClick={() => set({ pricing: "paid" })}
                  disabled={disabled}
                >
                  Paid
                </FilterChip>
              </div>
              {values.pricing === "paid" && (
                <div className={`relative ${values.price.length > 6 ? "w-full sm:w-80" : "w-[116px]"}`}>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-haze-200"
                  >
                    $
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={values.price}
                    onChange={(e) => set({ price: e.target.value })}
                    maxLength={60}
                    disabled={disabled}
                    aria-label="Price in dollars"
                    aria-invalid={Boolean(errors.price)}
                    className={inputClasses.replace("px-4", "pr-3 pl-8")}
                  />
                </div>
              )}
            </div>
            {errors.price && <p className="mt-1.5 text-sm text-neon-red">{errors.price}</p>}
          </div>
          {values.pricing === "paid" && (
            <FormField
              label="Ticket link"
              htmlFor="ticketUrl"
              optional
              error={errors.ticketUrl}
              hint="Where you sell them, like Showpass or Zeffy. The event page sends people there, then asks if they got one."
            >
              <input
                id="ticketUrl"
                type="text"
                inputMode="url"
                autoComplete="off"
                value={values.ticketUrl}
                onChange={(e) => set({ ticketUrl: e.target.value })}
                maxLength={500}
                disabled={disabled}
                aria-invalid={Boolean(errors.ticketUrl)}
                className={inputClasses}
              />
            </FormField>
          )}
          {shows("spots") ? (
            <FormField
              label="Number of spots"
              htmlFor="spots"
              optional
              error={errors.spots}
              hint={
                values.ticketUrl.trim()
                  ? "Set the limit on your ticket page too. Only it knows how many are left."
                  : "The event page shows how many are left."
              }
            >
              <input
                id="spots"
                type="text"
                inputMode="numeric"
                value={values.spots}
                onChange={(e) => set({ spots: e.target.value })}
                maxLength={6}
                autoFocus={opened.includes("spots")}
                disabled={disabled}
                aria-invalid={Boolean(errors.spots)}
                className={`${inputClasses} max-w-[220px]`}
              />
            </FormField>
          ) : (
            <div>
              <AddButton onClick={() => open("spots")} disabled={disabled}>
                Limit the spots
              </AddButton>
            </div>
          )}
        </FormSection>

        <FormSection
          title="Good to know"
          description="Up to four short facts people ask about. Skip it if there are none."
        >
          <GoodToKnowFields
            notes={values.notes}
            onChange={(notes) => set({ notes })}
            error={errors.notes}
            disabled={disabled}
          />
        </FormSection>

        <FormSection title="Help people find it">
          <div>
            <p className="font-semibold">What kind of event?</p>
            <div className="mt-3">
              <EventFormatPicker
                selected={values.formats}
                onChange={(formats) => set({ formats })}
                max={MAX_TAGS}
              />
            </div>
          </div>
          <div>
            <p className="font-semibold">What is it about?</p>
            <p className="mt-0.5 mb-3 text-sm text-haze-200">Pick up to {MAX_TAGS}.</p>
            <InterestPicker
              selected={values.topics}
              onChange={(topics) => set({ topics })}
              max={MAX_TAGS}
            />
          </div>
        </FormSection>
      </PreviewForm>

      {previewing && (
        <EventPagePreview
          event={preview}
          tags={[...labels(values.formats, formats), ...labels(values.topics, interests)]}
          onClose={() => setPreviewing(false)}
        />
      )}
      {/* It stays when the event saved without its photos: that has to be read. */}
      <Toast message={failure} onDismiss={() => setFailure(null)} autoHideMs={savedPath ? 0 : undefined} />
    </>
  );
}
