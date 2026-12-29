"use client";

import { useEffect } from "react";
import { Facebook, Instagram, Linkedin } from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useProfile } from "@/app/lib/profile-context";
import { useEditableForm } from "@/app/hooks/useEditableForm";
import { emptyProfile } from "@/app/lib/profile";
import { instagramHandle } from "@/app/lib/links";
import { updateMyName } from "@/app/lib/user";
import ProfileAvatar from "@/app/components/profile/ProfileAvatar";
import ToggleRow from "@/app/components/profile/edit/ToggleRow";
import SaveChangesBar from "@/app/components/profile/edit/SaveChangesBar";
import ProfileSectionState from "@/app/components/profile/edit/ProfileSectionState";
import FormField, { inputClasses, textareaClasses } from "@/app/components/ui/FormField";
import SectionTitle from "@/app/components/ui/SectionTitle";

const BIO_LIMIT = 500;

const NETWORKS = [
  {
    key: "instagram" as const,
    label: "Instagram",
    Icon: Instagram,
    hint: "Just the handle — we add instagram.com for you.",
  },
  {
    key: "facebook" as const,
    label: "Facebook",
    Icon: Facebook,
    hint: "facebook.com/your_name",
  },
  {
    key: "linkedin" as const,
    label: "LinkedIn",
    Icon: Linkedin,
    hint: "linkedin.com/in/your_name",
  },
];

/**
 * Name, photo, bio, links, and what of it other people get to see.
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
    <div>
      <SectionTitle size="md">Edit profile</SectionTitle>
      <p className="mt-1 text-haze-200">This is what other students see.</p>

      <ProfileSectionState profile={profile} failed={failed} />

      {profile && (
        <>
          <div className="mt-8 space-y-6">
            <div className="flex items-center gap-5">
              <ProfileAvatar name={draft.name || user.name} />
              <div>
                <p className="font-semibold text-white">Profile photo</p>
                {/* Said plainly rather than shown as a disabled upload button: a
                    control that cannot be used is a worse answer than a sentence. */}
                <p className="mt-1 max-w-sm text-sm text-haze-200">
                  Photo uploads aren&apos;t available yet. For now your profile shows the initials
                  of your name, and it follows the name below.
                </p>
              </div>
            </div>

            <FormField label="Name" htmlFor="name" hint="Shown on your profile and anywhere you post.">
              <input
                id="name"
                type="text"
                value={draft.name}
                maxLength={80}
                onChange={(event) => setField("name", event.target.value)}
                className={inputClasses}
              />
            </FormField>

            <FormField
              label="Bio"
              htmlFor="bio"
              hint={`${bioLength} of ${BIO_LIMIT} characters. Line breaks are kept.`}
            >
              <textarea
                id="bio"
                rows={5}
                maxLength={BIO_LIMIT}
                value={draft.bio ?? ""}
                onChange={(event) => setField("bio", event.target.value || null)}
                placeholder="A programmer looking to expand his social circle"
                className={textareaClasses}
              />
            </FormField>
          </div>

          <section className="mt-10">
            <h3 className="font-display text-lg leading-tight font-bold">Social media</h3>
            <p className="mt-1 text-sm text-haze-200">
              Any links you add appear as icons on your profile.
            </p>

            <div className="mt-4 space-y-5">
              {NETWORKS.map(({ key, label, Icon, hint }) => (
                <FormField key={key} label={label} htmlFor={key} hint={hint}>
                  <div className="relative">
                    <Icon
                      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-haze-200"
                      aria-hidden="true"
                    />
                    <input
                      id={key}
                      type="text"
                      value={draft.socialLinks[key] ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          socialLinks: {
                            ...current.socialLinks,
                            [key]: event.target.value || null,
                          },
                        }))
                      }
                      className={`${inputClasses} pl-11`}
                    />
                  </div>
                </FormField>
              ))}
            </div>
          </section>

          <section className="mt-10">
            <h3 className="font-display text-lg leading-tight font-bold">What people can see</h3>
            {/* divide-y rather than a border on each row, so there is no hairline
                above the first one or below the last. */}
            <div className="mt-2 divide-y divide-night-500">
              <ToggleRow
                title="Show interests"
                description="Anyone visiting your profile can see what you have picked."
                checked={draft.showInterests}
                onChange={(value) => setField("showInterests", value)}
                linkHref="/profile/edit/interests"
                linkLabel="Edit your interests"
              />
              <ToggleRow
                title="Show social media"
                description="Anyone visiting your profile see your social media links."
                checked={draft.showSocialLinks}
                onChange={(value) => setField("showSocialLinks", value)}
              />
            </div>
          </section>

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
    </div>
  );
}
