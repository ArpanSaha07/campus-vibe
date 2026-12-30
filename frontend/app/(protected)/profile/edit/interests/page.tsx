"use client";

import { useEffect } from "react";
import { useEditableForm } from "@/app/hooks/useEditableForm";
import { useProfile } from "@/app/lib/profile-context";
import { emptyProfile } from "@/app/lib/profile";
import { MAX_INTERESTS } from "@/app/lib/profile-options";
import InterestPicker from "@/app/components/profile/edit/InterestPicker";
import SaveChangesBar from "@/app/components/profile/edit/SaveChangesBar";
import ProfileSectionState from "@/app/components/profile/edit/ProfileSectionState";
import SettingsPanel from "@/app/components/profile/edit/SettingsPanel";

/**
 * Its own section, not a field on Edit profile: it is the one part of a profile
 * people come back to change on its own, and it would bury the name and bio.
 */
export default function InterestsPage() {
  const { profile, failed, save } = useProfile();
  const { draft, setField, dirty, commit, reinitialise } = useEditableForm(emptyProfile());

  useEffect(() => {
    if (profile) reinitialise(profile);
  }, [profile, reinitialise]);

  return (
    <SettingsPanel title="Interests" intro={`Pick up to ${MAX_INTERESTS}. We use these to suggest clubs and events you'd like.`}>
      <ProfileSectionState profile={profile} failed={failed} />

      {profile && (
        <>
          <InterestPicker
            selected={draft.interests}
            max={MAX_INTERESTS}
            onChange={(interests) => setField("interests", interests)}
          />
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
