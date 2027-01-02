"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import AddButton from "@/app/components/ui/AddButton";
import DeleteEvent from "@/app/components/event-form/DeleteEvent";
import EventCardPreview from "@/app/components/event-form/EventCardPreview";
import EventDateTimeField from "@/app/components/event-form/EventDateTimeField";
import EventFormatPicker from "@/app/components/event-form/EventFormatPicker";
import EventPagePreview from "@/app/components/event-form/EventPagePreview";
import EditablePhotos from "@/app/components/ui/EditablePhotos";
import PlaceField from "@/app/components/event-form/PlaceField";
import RegistrationFields from "@/app/components/event-form/RegistrationFields";
import RepeatField from "@/app/components/event-form/RepeatField";
import GoodToKnowFields from "@/app/components/event-form/GoodToKnowFields";
import InterestPicker from "@/app/components/profile/edit/InterestPicker";
import Button from "@/app/components/ui/Button";
import FilterChip from "@/app/components/ui/FilterChip";
import FormField, {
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
import { dayFromKey, dayKey } from "@/app/lib/agenda";
import { eventPath } from "@/app/lib/event-path";
import { parseApiError } from "@/app/lib/auth-errors";
import {
  MAX_EVENT_PHOTOS,
  addEventDates,
  createEvent,
  deleteEventImage,
  listSeries,
  setEventBanner,
  updateEvent,
  uploadEventImages,
} from "@/app/lib/event";
import {
  changeDraftPhoto,
  chooseDraftClub,
  createEventDraft,
  publishEventDraft,
  updateEventDraft,
  uploadDraftImages,
} from "@/app/lib/event-drafts";
import {
  MAX_TAGS,
  defaultEnd,
  eventFormValues,
  opensPerDate,
  previewEvent,
  registrationChanged,
  takesRegistration,
  toDraftFields,
  toEventFields,
  toMoreDates,
  validateDraft,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from "@/app/lib/event-form";
import { repeatText } from "@/app/lib/event-repeat";
import { eventCalendarDay } from "@/app/lib/event-zone";
import { addDays, campusToday } from "@/app/lib/my-events";
import { hasRegistrationDates } from "@/app/lib/registration";
import type { ApiEvent, EventDraft, EventInstance, ManagedClub } from "@/app/types";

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
 * Creating an event, working on a draft of one, and editing one. One form for
 * all, so the fields cannot drift apart. With `event` or `draft` the club is
 * shown rather than chosen: neither can change clubs (D-10).
 *
 * Optional details hide behind a button each, and a saved one shows at once.
 */
export default function EventForm({
  clubs,
  initialClub = "",
  event,
  draft,
  draftPhotos = [],
  picksClub = false,
  backTo,
}: {
  /** The clubs to choose from. For an edit, the event's own. */
  clubs: Pick<ManagedClub, "clubId" | "clubName" | "logo">[];
  initialClub?: string;
  /** The event as the API holds it. */
  event?: ApiEvent;
  draft?: EventDraft;
  /** The draft's photos, as something an image can show. */
  draftPhotos?: string[];
  /** For a platform admin finishing a draft from Instagram, who says whose it is. */
  picksClub?: boolean;
  /** Where leaving and saving a draft go, instead of the club's events. */
  backTo?: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState(() =>
    eventFormValues(event ?? draft?.fields, draft?.clubId ?? initialClub, Boolean(draft?.importedFrom)),
  );
  const [before] = useState(values);
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [opened, setOpened] = useState<Detail[]>([]);
  /** Shows the address a picked place filled in, without moving there. */
  const [addressPicked, setAddressPicked] = useState(false);
  /** Until someone picks an end, it follows the start. */
  const [endPicked, setEndPicked] = useState(event !== undefined || Boolean(draft?.fields.endTime));
  const [saving, setSaving] = useState<"event" | "draft" | null>(null);
  /** Set once a draft is stored, so a second try changes it rather than adding another. */
  const [draftId, setDraftId] = useState(draft?.id ?? null);
  /** The club the stored draft is under. */
  const [draftClub, setDraftClub] = useState(draft?.clubId ?? "");
  /** For an event that repeats: whether the change reaches its later dates. */
  const [following, setFollowing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /** The event's page, once it saved but its photos did not. */
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [now] = useState(() => new Date());
  const { photos, pick, busy, error: photoError, files, hasStored, reset } = useFormPhotos({
    initial: event ? storedPhotos(event) : draftPhotos,
    max: MAX_EVENT_PHOTOS,
    owner: "An event",
    changeStored: async (action, index, stored) =>
      event
        ? storedPhotos(
            await (action === "banner" ? setEventBanner : deleteEventImage)(String(event.id), index),
          )
        : changeDraftPhoto(draftId!, action, index, stored),
    // Nothing public shows a draft.
    revalidate: event ? revalidateEvents : async () => {},
  });
  const { formats } = useEventFormats();
  const { interests } = useInterestCatalogue();

  /** The other days a repeating event is up on. */
  const [upDays, setUpDays] = useState<string[]>([]);
  /** Whether those days open for registration in turn. Null until known. */
  const [perDateNow, setPerDateNow] = useState<boolean | null>(null);
  const seriesId = event?.seriesId;
  const editedId = event && String(event.id);
  const opensAt = event?.registrationOpensAt;
  const closesAt = event?.registrationClosesAt;
  useEffect(() => {
    if (!seriesId) return;
    let cancelled = false;
    listSeries(seriesId)
      // Without them the calendar does not mark them, and the server still refuses a double.
      .catch(() => [])
      .then((dates) => {
        if (cancelled) return;
        const others = dates.filter(({ eventId }) => eventId !== editedId);
        setUpDays(others.map(({ dateTime }) => dayKey(eventCalendarDay(dateTime))));
        const dated = others.filter(hasRegistrationDates);
        if (dated.length > 0) {
          const same = (a?: Date | null, b?: string | null) =>
            (a?.getTime() ?? 0) === (b ? new Date(b).getTime() : 0);
          setPerDateNow(
            !dated.every(
              (other) =>
                same(other.registrationOpensAt, opensAt) && same(other.registrationClosesAt, closesAt),
            ),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [seriesId, editedId, opensAt, closesAt]);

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

  const shows = (key: Detail) =>
    opened.includes(key) ||
    (key === "address" && addressPicked) ||
    ((event ?? draft) !== undefined && values[key] !== "");
  const open = (key: Detail) => setOpened((prev) => [...prev, key]);

  const club = clubs.find(({ clubId }) => clubId === values.clubId);
  const clubName = event?.organizerName ?? club?.clubName ?? "";
  const preview = previewEvent(
    values,
    clubName,
    photos.map(({ src }) => src),
    now,
  );
  const labels = (slugs: string[], list: { slug: string; label: string }[] | null) =>
    slugs.map((slug) => list?.find((entry) => entry.slug === slug)?.label ?? slug);

  const disabled = saving !== null || savedPath !== null;
  const startDate = dayFromKey(values.startDay);

  /** False when something is wrong, after going to it. */
  function passes(found: EventFormErrors): boolean {
    setErrors(found);
    if (Object.keys(found).length === 0) return true;
    setRefusals((count) => count + 1);
    return false;
  }

  /** Stores the draft with its photos. Safe to try again after any part of it failed. */
  async function storeDraft(): Promise<number> {
    const fields = toDraftFields(values);
    let id = draftId;
    if (id === null) {
      ({ id } = await createEventDraft(values.clubId, fields));
      setDraftId(id);
    } else {
      if (picksClub && values.clubId && values.clubId !== draftClub) {
        await chooseDraftClub(id, values.clubId);
        setDraftClub(values.clubId);
      }
      await updateEventDraft(id, fields);
    }
    if (files.length > 0) {
      await uploadDraftImages(id, files);
      reset(photos.map(({ src }) => src));
    }
    return id;
  }

  async function saveDraft() {
    if (disabled || busy) return;
    const found = validateDraft(values);
    // Whose it is can wait too, while nobody has said.
    if (picksClub && !draftClub) delete found.clubId;
    if (!passes(found)) return;

    setSaving("draft");
    setFailure(null);
    try {
      await storeDraft();
    } catch (err) {
      setFailure(parseApiError(err, "The draft didn't save. Try again in a moment."));
      setSaving(null);
      return;
    }
    router.push(backTo ?? `${manageEvents}?tab=drafts`);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (disabled || busy) return;
    if (!passes(validateEventForm(values, event))) return;

    setSaving("event");
    setFailure(null);
    let saved: EventInstance;
    try {
      const fields = toEventFields(values);
      if (event) {
        saved = await updateEvent(
          String(event.id),
          {
            ...fields,
            // An edit that leaves registration alone leaves it alone on the later dates.
            registrationPerDate: registrationChanged(values, before)
              ? opensPerDate(values, perDateNow)
              : null,
          },
          following,
        );
      } else if (draftId !== null) {
        // Its photos go with it.
        saved = await publishEventDraft(await storeDraft());
      } else {
        saved = await createEvent({
          ...fields,
          organizerId: values.clubId,
          ...toMoreDates(values),
        });
      }
    } catch (err) {
      setFailure(parseApiError(err, "That didn't save. Try again in a moment."));
      setSaving(null);
      return;
    }
    const path = eventPath(saved);

    const unsaved: string[] = [];
    if (files.length > 0 && draftId === null) {
      try {
        // A new event that repeats shows the same photos on every date.
        await uploadEventImages(saved.eventId, files, event ? following : values.repeats !== "");
      } catch (err) {
        unsaved.push(`The photos didn't upload. ${parseApiError(err, "The upload was refused.")}`);
      }
    }
    // After the photos, which the new dates get too.
    if (event && (event.seriesId ? values.customDates.length > 0 && values.repeats === "CUSTOM" : values.repeats)) {
      try {
        await addEventDates(saved.eventId, toMoreDates(values, perDateNow));
      } catch (err) {
        unsaved.push(`The new dates weren't added. ${parseApiError(err, "Try again in a moment.")}`);
      }
    }

    // Past the writes, never inside their try (BUG-045), and caught on its own
    // (BUG-047): a failed revalidation is a stale list, not a failed save.
    try {
      await revalidateEvents();
    } catch {
      // The pages catch up within five minutes.
    }

    if (unsaved.length > 0) {
      setSaving(null);
      setSavedPath(path);
      setFailure(`The event saved, but not all of it. ${unsaved.join(" ")}`);
      return;
    }
    router.push(path);
  }

  const busyNow = saving === "event";
  const submitLabel = event
    ? busyNow
      ? "Saving…"
      : "Save changes"
    : draft
      ? busyNow
        ? "Publishing…"
        : "Publish"
      : busyNow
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
        <Button type="submit" size="lg" disabled={saving !== null || busy} className="flex-1 px-4!">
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
        <>
          {!savedPath && (
            <Button
              tone="ghost"
              onClick={saveDraft}
              disabled={saving !== null || busy}
              className={secondClasses}
            >
              {saving === "draft" ? (
                "Saving…"
              ) : (
                <span>
                  Save<span className="max-lg:sr-only"> as</span> draft
                </span>
              )}
            </Button>
          )}
          <Button tone="ghost" onClick={() => setPreviewing(true)} className={secondClasses}>
            <Eye className="h-5 w-5" aria-hidden="true" />
            <span className="max-lg:sr-only">Preview page</span>
          </Button>
        </>
      )}
    </>
  );

  return (
    <>
      <PreviewForm
        title={event ? "Edit event" : draft ? "Finish your draft" : "Create an event"}
        backTo={backTo ?? (values.clubId ? (draft ? `${manageEvents}?tab=drafts` : manageEvents) : "/manage")}
        onSubmit={submit}
        formRef={formRef}
        preview={
          <EventCardPreview event={preview} timed={Boolean(values.startDay && values.startTime)} />
        }
        actions={actions}
        after={
          event && (
            <DeleteEvent
              eventId={String(event.id)}
              repeats={Boolean(event.seriesId)}
              onDeleted={() => router.push(manageEvents)}
            />
          )
        }
      >
        {event?.seriesId && event.repeats && (
          <FormSection
            title="Which dates?"
            description={`${event.repeats === "CUSTOM" ? "This event has several dates" : `This event repeats: ${repeatText(event.repeats).toLowerCase()}`}. Moving or removing a photo it already has changes this date only.`}
          >
            <div role="group" aria-label="Which dates to change" className="flex flex-wrap gap-2">
              <FilterChip selected={!following} onClick={() => setFollowing(false)} disabled={disabled}>
                Only this date
              </FilterChip>
              <FilterChip selected={following} onClick={() => setFollowing(true)} disabled={disabled}>
                This and later dates
              </FilterChip>
            </div>
          </FormSection>
        )}
        {draft?.importedFrom && (
          <FormSection
            title="Check before you publish"
            description={
              <>
                We read this from{" "}
                {draft.sourceUrl ? (
                  <a
                    href={draft.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-neon-lavender underline underline-offset-4 hover:text-white"
                  >
                    @{draft.importedFrom} on Instagram
                  </a>
                ) : (
                  `@${draft.importedFrom} on Instagram`
                )}
                . What the post did not say is empty.
              </>
            }
          >
            <ul className="list-disc pl-5 [overflow-wrap:anywhere]">
              {draft.reviewReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </FormSection>
        )}
        <FormSection title="The basics">
          {event || (draft && !picksClub) ? (
            <div className="flex items-center gap-3 text-[17px] font-bold">
              <InitialsTile name={clubName} image={club?.logo} className="h-12 w-12 text-base" />
              {clubName}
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
                  // A stored draft belongs to its club.
                  disabled={disabled || (draftId !== null && !picksClub)}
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
          <RepeatField
            values={values}
            event={event}
            upDays={upDays}
            onChange={set}
            errors={errors}
            disabled={disabled}
          />
        </FormSection>

        <FormSection title="Where">
          <FormField label="Place" htmlFor="place" required="star" error={errors.place}>
            <PlaceField
              id="place"
              value={values.place}
              clubId={values.clubId}
              // The picked place and its address no longer go with other words.
              onType={(place) => set({ place, ...(values.placeId ? { placeId: "", address: "" } : null) })}
              onPick={({ placeId, name, address }) => {
                set({ place: name, placeId, address });
                setAddressPicked(true);
              }}
              disabled={disabled}
              invalid={Boolean(errors.place)}
            />
          </FormField>
          {PLACE_DETAILS.filter(({ key }) => shows(key)).map(({ key, label, hint, max }) => (
            <FormField key={key} label={label} htmlFor={key} optional hint={hint}>
              <input
                id={key}
                type="text"
                value={values[key]}
                onChange={(e) =>
                  // Another address is another place on the map.
                  set({ [key]: e.target.value, ...(key === "address" ? { placeId: "" } : null) })
                }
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
                  onClick={() => set({ pricing: "free", price: "" })}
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
          {shows("spots") ? (
            <FormField
              label="Number of spots"
              htmlFor="spots"
              optional
              error={errors.spots}
              hint={
                takesRegistration(values) && values.ticketUrl.trim()
                  ? `Set the limit on your ${values.pricing === "paid" ? "ticket" : "registration"} page too. Only it knows how many are left.`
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

        <RegistrationFields
          values={values}
          isNew={!event}
          severalDates={
            event?.seriesId ? following || values.customDates.length > 0 : values.repeats !== ""
          }
          perDate={opensPerDate(values, perDateNow)}
          onChange={set}
          errors={errors}
          disabled={disabled}
        />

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
