"use client";

import { useEffect } from "react";
import { Facebook, Instagram, Linkedin } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useProfile } from "@/app/lib/profile-context";
import { useEditableForm } from "@/app/hooks/useEditableForm";
import { emptyProfile } from "@/app/lib/profile";
import { instagramHandle } from "@/app/lib/links";
import { updateMyName } from "@/app/lib/user";
import SaveChangesBar from "@/app/components/profile/edit/SaveChangesBar";
import ProfileSectionState from "@/app/components/profile/edit/ProfileSectionState";
import SettingsPanel from "@/app/components/profile/edit/SettingsPanel";
import FormField, {
  checkClasses,
  iconInputClasses,
  inputClasses,
  textareaClasses,
} from "@/app/components/ui/FormField";

const BIO_LIMIT = 500;

const NETWORKS = [
  { key: "instagram", label: "Instagram", Icon: Instagram, placeholder: "your handle" },
  { key: "linkedin", label: "LinkedIn", Icon: Linkedin, placeholder: "linkedin.com/in/your_name" },
  { key: "facebook", label: "Facebook", Icon: Facebook, placeholder: "facebook.com/your_name" },
] as const;

const SHOWN = [
  { key: "showInterests", label: "My interests" },
  { key: "showSocialLinks", label: "My social links" },
] as const;

/**
 * Name, bio, links, and what of it other people get to see.
 *
 * Name is seeded from the account rather than the profile: it lives on `User`,
 * which the contract pins to the backend, while everything else here is
 * `UserProfile`. One form edits both, so the save writes to two endpoints --
 * PATCH /api/v1/users/me for the name, PUT /api/v1/users/me/profile for the
 * rest -- which is why the draft keeps `name` beside the profile rather than in
 * a second form with its own Save.
 */
export default function EditProfilePage() {
  const { user, applyUser } = useAuth();
  const { profile, failed, save } = useProfile();

  const { draft, setDraft, setField, dirty, commit, reinitialise } = useEditableForm({
    name: user?.name ?? "",
    ...emptyProfile(),
  });

  // The form mounts before the profile lands, so the loaded value has to be
  // adopted rather than passed as an initial one. Also re-runs after a name
  // save, when applyUser has put the new account into context -- by then the
  // draft already matches, so this only moves the baseline.
  useEffect(() => {
    if (profile) {
      reinitialise({
        name: user?.name ?? "",
        ...profile,
        socialLinks: {
          ...profile.socialLinks,
          // Stored as the full URL, edited as a handle -- Arpan, 2026-09-10.
          // Without this the field asks for `your_name` and is then filled with
          // `https://instagram.com/your_name`, and saving that round-trips the
          // URL back through the handle rule every time. The fallback keeps a
          // value the rule does not recognise visible rather than blanking it,
          // so nobody loses a link to a silent transform.
          instagram:
            instagramHandle(profile.socialLinks.instagram) ??
            profile.socialLinks.instagram,
        },
      });
    }
  }, [profile, user?.name, reinitialise]);

  if (!user) return null;

  const bioLength = draft.bio?.length ?? 0;

  return (
    <SettingsPanel title="Edit profile">
      <ProfileSectionState profile={profile} failed={failed} />

      {profile && (
        <>
          <div className="grid gap-5 lg:grid-cols-2 lg:gap-y-7">
            <div className="lg:col-span-2">
              <FormField
                label="Name"
                htmlFor="name"
                hint="Shown on your profile and anywhere you post."
              >
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  value={draft.name}
                  maxLength={80}
                  onChange={(event) => setField("name", event.target.value)}
                  className={inputClasses}
                />
              </FormField>
            </div>

            <div className="lg:col-span-2">
              <FormField
                label="Bio"
                htmlFor="bio"
                hint={`${bioLength} of ${BIO_LIMIT} characters`}
              >
                <textarea
                  id="bio"
                  rows={5}
                  maxLength={BIO_LIMIT}
                  value={draft.bio ?? ""}
                  onChange={(event) => setField("bio", event.target.value || null)}
                  className={textareaClasses}
                />
              </FormField>
            </div>

            {NETWORKS.map(({ key, label, Icon, placeholder }) => (
              <FormField key={key} label={label} htmlFor={key} optional>
                <div className="relative">
                  <Icon
                    className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-haze-200"
                    aria-hidden="true"
                  />
                  <input
                    id={key}
                    type="text"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={draft.socialLinks[key] ?? ""}
                    placeholder={placeholder}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        socialLinks: { ...current.socialLinks, [key]: event.target.value || null },
                      }))
                    }
                    className={iconInputClasses}
                  />
                </div>
              </FormField>
            ))}
          </div>

          <fieldset className="mt-6">
            <legend className="font-semibold">On your profile, show</legend>
            {SHOWN.map(({ key, label }) => (
              <label
                key={key}
                className="mt-1 flex min-h-11 w-fit cursor-pointer items-center gap-3.5 text-[17px] font-semibold"
              >
                <input
                  type="checkbox"
                  checked={draft[key]}
                  onChange={(event) => setField(key, event.target.checked)}
                  className={checkClasses}
                />
                {label}
              </label>
            ))}
          </fieldset>

          <SaveChangesBar
            dirty={dirty}
            onSave={async () => {
              const { name, ...rest } = draft;
              // Name first, and only when it actually changed -- a PATCH on
              // every save would write the same string back on a bio edit.
              // applyUser puts the response straight into the auth context so
              // the navbar updates without a reload.
              if (name.trim() !== user.name) {
                applyUser(await updateMyName(name.trim()));
              }
              await save(rest);
              commit();
            }}
          />
        </>
      )}
    </SettingsPanel>
  );
}
