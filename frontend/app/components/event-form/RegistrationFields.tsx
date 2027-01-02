"use client";

import type { ReactNode } from "react";
import EventDateTimeField from "@/app/components/event-form/EventDateTimeField";
import FilterChip from "@/app/components/ui/FilterChip";
import FormField, { inputClasses } from "@/app/components/ui/FormField";
import FormSection from "@/app/components/ui/FormSection";
import { dayFromKey } from "@/app/lib/agenda";
import { takesRegistration, type EventFormErrors, type EventFormValues } from "@/app/lib/event-form";
import { campusToday } from "@/app/lib/my-events";

/** What a closing day means until somebody picks a time. */
const END_OF_DAY = "23:59";

/**
 * Whether people have to register, where, and from when until when. A paid event
 * always sells tickets, so only a free one is asked. Nothing until the price is known.
 */
export default function RegistrationFields({
  values,
  isNew,
  severalDates,
  perDate,
  onChange,
  errors,
  disabled,
}: {
  values: EventFormValues;
  isNew: boolean;
  /** Whether what is saved reaches more than one date. */
  severalDates: boolean;
  /** Whether those dates each open in turn. */
  perDate: boolean;
  onChange: (change: Partial<EventFormValues>) => void;
  errors: EventFormErrors;
  disabled: boolean;
}) {
  if (values.pricing === null) return null;
  const paid = values.pricing === "paid";
  const on = takesRegistration(values);
  const dated = Boolean(values.opensDay || values.closesDay);
  const min = isNew ? campusToday() : null;
  const max = dayFromKey(values.endDay);

  return (
    <FormSection title={paid ? "Tickets" : "Registration"}>
      {!paid && (
        <div>
          <p className="font-semibold">Do people need to register?</p>
          <div role="group" aria-label="Do people need to register?" className="mt-3 flex flex-wrap gap-2">
            <FilterChip selected={!on} onClick={() => onChange({ registers: false })} disabled={disabled}>
              No, anyone can come
            </FilterChip>
            <FilterChip selected={on} onClick={() => onChange({ registers: true })} disabled={disabled}>
              Yes
            </FilterChip>
          </div>
        </div>
      )}
      {on && (
        <>
          <FormField
            label={paid ? "Ticket link" : "Registration link"}
            htmlFor="ticketUrl"
            optional
            error={errors.ticketUrl}
            hint={
              paid
                ? "Where you sell them, like Showpass or Zeffy. The event page sends people there, then asks if they got one."
                : "Your form, like a Google Form. Without one, people save a spot on CampusVibe. You can add it later."
            }
          >
            <input
              id="ticketUrl"
              type="text"
              inputMode="url"
              autoComplete="off"
              value={values.ticketUrl}
              onChange={(e) => onChange({ ticketUrl: e.target.value })}
              maxLength={500}
              disabled={disabled}
              aria-invalid={Boolean(errors.ticketUrl)}
              className={inputClasses}
            />
          </FormField>
          <div>
            <div className="grid gap-5 xl:grid-cols-2">
              <Clearable
                label={paid ? "the sale start" : "the opening date"}
                shown={Boolean(values.opensDay || values.opensTime)}
                onClear={() => onChange({ opensDay: "", opensTime: "" })}
                disabled={disabled}
              >
                <EventDateTimeField
                  id="opens"
                  label={paid ? "Sale starts" : "Registration opens"}
                  optional
                  day={values.opensDay}
                  time={values.opensTime}
                  onChange={(opensDay, opensTime) => onChange({ opensDay, opensTime })}
                  min={min}
                  max={max}
                  error={errors.opensDay}
                  disabled={disabled}
                />
              </Clearable>
              <Clearable
                label={paid ? "the sale end" : "the closing date"}
                shown={Boolean(values.closesDay || values.closesTime)}
                onClear={() => onChange({ closesDay: "", closesTime: "" })}
                disabled={disabled}
              >
                <EventDateTimeField
                  id="closes"
                  label={paid ? "Sale ends" : "Registration closes"}
                  optional
                  day={values.closesDay}
                  time={values.closesTime}
                  onChange={(closesDay, closesTime) =>
                    onChange({ closesDay, closesTime: closesTime || END_OF_DAY })
                  }
                  min={dayFromKey(values.opensDay) ?? min}
                  max={max}
                  error={errors.closesDay}
                  disabled={disabled}
                />
              </Clearable>
            </div>
            <p className="mt-3 text-sm text-haze-200">
              Montreal time. Leave both empty if people can {paid ? "buy" : "register"} from now until
              the event.
            </p>
          </div>
          {severalDates && dated && (
            <div>
              <p className="font-semibold">For the other dates of the event</p>
              <div role="group" aria-label="For the other dates of the event" className="mt-3 flex flex-wrap gap-2">
                <FilterChip
                  selected={!perDate}
                  onClick={() => onChange({ registrationPerDate: false })}
                  disabled={disabled}
                >
                  Same days for all
                </FilterChip>
                <FilterChip
                  selected={perDate}
                  onClick={() => onChange({ registrationPerDate: true })}
                  disabled={disabled}
                >
                  As long before each
                </FilterChip>
              </div>
              <p className="mt-2 text-sm text-haze-200">
                {perDate
                  ? "Like weekly trivia: each week opens as many days ahead as this one."
                  : "Like a play: every night opens together."}
              </p>
            </div>
          )}
        </>
      )}
    </FormSection>
  );
}

/** A field with a way to empty it, once there is something in it. */
function Clearable({
  label,
  shown,
  onClear,
  disabled,
  children,
}: {
  label: string;
  shown: boolean;
  onClear: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      {children}
      {shown && (
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          aria-label={`Clear ${label}`}
          className="min-h-11 cursor-pointer font-semibold text-haze-200 hover:text-white disabled:cursor-not-allowed"
        >
          Clear
        </button>
      )}
    </div>
  );
}
