"use client";

import { useEffect } from "react";
import { useEditableForm } from "@/app/hooks/useEditableForm";
import { useProfile } from "@/app/lib/profile-context";
import { emptyProfile } from "@/app/lib/profile";
import { DEGREES, MCGILL_FACULTIES, withStored } from "@/app/lib/profile-options";
import SettingsPanel from "@/app/components/profile/edit/SettingsPanel";
import SubjectPicker from "@/app/components/profile/edit/SubjectPicker";
import SaveChangesBar from "@/app/components/profile/edit/SaveChangesBar";
import ProfileSectionState from "@/app/components/profile/edit/ProfileSectionState";
import FormField, { selectClasses } from "@/app/components/ui/FormField";

const FACULTIES = MCGILL_FACULTIES.map((faculty) => ({ value: faculty, label: faculty }));

/**
 * Degree, faculty and subjects.
 *
 * Two closed lists and one open one. Degree and faculty are enumerable and
 * shared — a hundred students typing `engineering` six different ways cannot be
 * matched against each other — while subjects are free text because no list of
 * courses would ever be complete enough to be worth the frustration.
 *
 * Both selects offer a blank first option rather than defaulting to the first
 * real value. Without it the form would claim on load that everyone is a
 * Bachelor's student in Agricultural and Environmental Sciences, and the only
 * way to say otherwise would be to notice and correct it.
 *
 * The draft is the *whole* profile even though this screen shows three fields
 * of it, because the save replaces everything. `useProfile` is what makes the
 * other fields real values rather than the nulls of an empty profile.
 */
export default function ProgramInfoPage() {
  const { profile, failed, save } = useProfile();
  const { draft, setField, dirty, commit, reinitialise } = useEditableForm(emptyProfile());

  useEffect(() => {
    if (profile) reinitialise(profile);
  }, [profile, reinitialise]);

  const selects = [
    { key: "degree", label: "Degree", empty: "Select a degree", options: DEGREES },
    { key: "faculty", label: "Faculty", empty: "Select a faculty", options: FACULTIES },
  ] as const;

  return (
    <SettingsPanel title="Program info">
      <ProfileSectionState profile={profile} failed={failed} />

      {profile && (
        <>
          <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-5 lg:gap-y-6">
            {selects.map(({ key, label, empty, options }) => (
              <FormField key={key} label={label} htmlFor={key}>
                <select
                  id={key}
                  value={draft[key] ?? ""}
                  onChange={(event) => setField(key, event.target.value || null)}
                  className={selectClasses}
                >
                  <option value="">{empty}</option>
                  {withStored(options, draft[key]).map(({ value, label: text }) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </select>
              </FormField>
            ))}
            <div className="lg:col-span-2">
              <SubjectPicker
                subjects={draft.subjects}
                onChange={(subjects) => setField("subjects", subjects)}
              />
            </div>
          </div>

          <SaveChangesBar
            dirty={dirty}
            onSave={async () => {
              await save(draft);
              commit();
            }}
          />
        </>
      )}
    </SettingsPanel>
  );
}
