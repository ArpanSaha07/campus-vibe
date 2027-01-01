"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { ClubCategorySelect, ClubLinksFields, FeaturedField } from "@/app/components/club/ClubFields";
import InterestChips from "@/app/components/manage/InterestChips";
import Button from "@/app/components/ui/Button";
import EditablePhotos from "@/app/components/ui/EditablePhotos";
import EmptyState from "@/app/components/ui/EmptyState";
import FormField, { inputClasses, textareaClasses } from "@/app/components/ui/FormField";
import FormSection from "@/app/components/ui/FormSection";
import InitialsTile from "@/app/components/ui/InitialsTile";
import Toast from "@/app/components/ui/Toast";
import { useFeaturedFull } from "@/app/hooks/useFeaturedFull";
import { useFormPhotos } from "@/app/hooks/useFormPhotos";
import { revalidateClubs, revalidateEvents } from "@/app/lib/actions/revalidate";
import { parseSocialLinks, toClub } from "@/app/lib/adapters";
import { parseApiError } from "@/app/lib/auth-errors";
import { readPreview } from "@/app/lib/image-preview";
import { instagramHandle } from "@/app/lib/links";
import { useManageClub } from "@/app/lib/manage-club-context";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import {
  deleteClubImage,
  getClubForEdit,
  setClubBanner,
  updateClub,
  uploadClubImages,
  uploadClubLogo,
} from "@/app/lib/services/clubService";
import {
  ACCEPTED_IMAGE_TYPES,
  validateClubForm,
  validateImageFile,
} from "@/app/lib/validators/clubValidator";
import type { ApiClub, ClubSocialLinks, FormErrors } from "@/app/types";

const MAX_CLUB_PHOTOS = 10;

interface Fields {
  name: string;
  description: string;
  category: string | null;
  interests: string[];
  socialLinks: ClubSocialLinks;
  featured: boolean;
}

function fieldsFrom(api: ApiClub): Fields {
  const links = parseSocialLinks(api.socialLinks);
  return {
    name: api.name,
    description: api.description ?? "",
    category: api.category,
    interests: api.interests,
    featured: api.featured,
    socialLinks: {
      email: links.email ?? "",
      website: links.website ?? "",
      facebook: links.facebook ?? "",
      // Stored as the full URL the server built; the field asks for the handle.
      instagram: links.instagram ? (instagramHandle(links.instagram) ?? links.instagram) : "",
      // Whole links, so no handle round trip -- what is stored is what the
      // field shows. Every key must appear here: one left out is read as empty
      // and saved back as empty, quietly clearing it.
      linkedin: links.linkedin ?? "",
      linktree: links.linktree ?? "",
    },
  };
}

/**
 * The club editor: everything on the club's page, for everyone who can open its
 * dashboard (CEM-01).
 *
 * Two things are left out on purpose. The slug is the club's address and does
 * not change (CEM-03), and the official email is how a club is recovered, so
 * only a platform admin changes it, on the overview.
 *
 * Reads the club uncached, not from the layout, which knows its name and logo only.
 */
export default function ClubEditForm({ clubId }: { clubId: string }) {
  const [club, setClub] = useState<ApiClub | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getClubForEdit(clubId)
      .then((api) => {
        if (!cancelled) setClub(api);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clubId]);

  if (failed) {
    return (
      <EmptyState
        title="The club page didn't load"
        body="The server didn't answer. Refresh to try again."
      />
    );
  }
  if (!club) {
    return (
      <p role="status" className="text-haze-200">
        Loading the club…
      </p>
    );
  }
  return <Editor initial={club} />;
}

function Editor({ initial }: { initial: ApiClub }) {
  const clubId = initial.id;
  const { reload } = useManageClub();
  const { refresh: refreshManagedClubs } = useManagedClubs();

  const [club, setClub] = useState(initial);
  const [fields, setFields] = useState(() => fieldsFrom(initial));
  const featuredFull = useFeaturedFull(club.featured);
  const [logo, setLogo] = useState<{ file: File; src: string } | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");
  const logoInput = useRef<HTMLInputElement>(null);

  const photos = useFormPhotos({
    initial: toClub(initial).images,
    max: MAX_CLUB_PHOTOS,
    owner: "A club",
    changeStored: async (action, index) => {
      const change = action === "banner" ? setClubBanner : deleteClubImage;
      return toClub(await change(clubId, index)).images;
    },
    revalidate: revalidateClubs,
  });

  const formRef = useRef<HTMLFormElement>(null);
  const [refusals, setRefusals] = useState(0);
  // The button is a long way from the fields, so go to the first one that is
  // wrong. In an effect, because the messages have to be there first.
  useEffect(() => {
    if (refusals === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-error]')
      ?.focus();
  }, [refusals]);

  function set(change: Partial<Fields>) {
    setFields((prev) => ({ ...prev, ...change }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(change)) delete next[key as keyof FormErrors];
      return next;
    });
  }

  const setLink = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFields((prev) => ({
      ...prev,
      socialLinks: { ...prev.socialLinks, [name.replace("social_", "")]: value },
    }));
    setErrors((prev) => ({ ...prev, social: undefined }));
  }, []);

  async function pickLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Emptied, or picking the same file again does nothing.
    event.target.value = "";
    if (!file) return;
    const check = validateImageFile(file);
    setErrors((prev) => ({ ...prev, logo: check.error }));
    if (check.valid) setLogo({ file, src: await readPreview(file) });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving || photos.busy) return;
    setSaved("");

    // The create form's rules without the check that the name is free: the slug
    // stays on a rename, so another club's name is no conflict. `propose`
    // because the contact email is optional here.
    const found = await validateClubForm(
      { ...fields, logo: null, photos: [], message: "" },
      async () => false,
      "propose",
    );
    // The server cannot clear a category, so say so instead of quietly keeping it.
    if (club.category && !fields.category) found.category = "Pick a category";
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setRefusals((count) => count + 1);
      return;
    }

    setSaving(true);
    const renamed = fields.name.trim() !== club.name;
    let step = "The changes";
    try {
      await updateClub(clubId, {
        ...fields,
        featured: fields.featured === club.featured ? undefined : fields.featured,
      });
      if (logo) {
        step = "The text saved, but the logo";
        await uploadClubLogo(clubId, logo.file);
        setLogo(null);
      }
      if (photos.files.length > 0) {
        step = "Everything else saved, but the photos";
        await uploadClubImages(clubId, photos.files);
      }
    } catch (err) {
      setErrors({ general: `${step} didn't save. ${parseApiError(err, "Try again in a moment.")}` });
      return;
    } finally {
      setSaving(false);
    }
    setSaved("Saved. Your club page shows the changes now.");

    // Past the writes, never inside their try (BUG-045), and caught on its own
    // (BUG-047): a failure here is a stale screen, not a failed save.
    try {
      const fresh = await getClubForEdit(clubId);
      setClub(fresh);
      setFields(fieldsFrom(fresh));
      photos.reset(toClub(fresh).images);
      await revalidateClubs();
      // Every event carries its organizer's name, and the event reads are cached.
      if (renamed) await revalidateEvents();
      refreshManagedClubs();
      await reload();
    } catch {
      setSaved("Saved. Refresh to see every change.");
    }
  }

  return (
    <>
      {/* noValidate: our validator writes the messages, not the browser (BUG-049). */}
      <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-9 pt-2 lg:gap-3 lg:p-0">
        <FormSection title="The club">
          <div>
            <div className="flex items-center gap-4">
              <InitialsTile
                name={fields.name}
                image={logo?.src ?? toClub(club).logo}
                className="h-20 w-20 rounded-card! text-2xl"
              />
              <Button tone="ghost" onClick={() => logoInput.current?.click()} disabled={saving}>
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                {club.logo || logo ? "Change logo" : "Add a logo"}
              </Button>
            </div>
            {/* Behind the button above, which is what people reach. */}
            <input
              ref={logoInput}
              type="file"
              aria-label="Logo file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              onChange={pickLogo}
              className="hidden"
            />
            {errors.logo && (
              <p role="alert" className="mt-2 text-sm text-neon-red">
                {errors.logo}
              </p>
            )}
          </div>

          <FormField label="Name" htmlFor="name" error={errors.name}>
            <input
              id="name"
              type="text"
              value={fields.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={100}
              disabled={saving}
              autoComplete="off"
              aria-required="true"
              aria-invalid={Boolean(errors.name)}
              className={inputClasses}
            />
          </FormField>
          <FormField label="Description" htmlFor="description" error={errors.description}>
            <textarea
              id="description"
              rows={5}
              value={fields.description}
              onChange={(e) => set({ description: e.target.value })}
              maxLength={1000}
              disabled={saving}
              aria-required="true"
              aria-invalid={Boolean(errors.description)}
              className={textareaClasses}
            />
          </FormField>
          <FormField label="Category" htmlFor="category" error={errors.category}>
            <ClubCategorySelect
              value={fields.category}
              onChange={(category) => set({ category })}
              disabled={saving}
              invalid={Boolean(errors.category)}
            />
          </FormField>
          <InterestChips
            title="What the club is about"
            selected={fields.interests}
            onChange={(interests) => set({ interests })}
            max={8}
            disabled={saving}
          />
        </FormSection>

        <FormSection
          title="Photos"
          description={`Up to ${MAX_CLUB_PHOTOS}. The first one is the banner.${
            photos.hasStored ? " Changes to photos already here save at once." : ""
          }`}
        >
          <EditablePhotos
            photos={photos.photos}
            max={MAX_CLUB_PHOTOS}
            onPick={photos.pick}
            disabled={saving || photos.busy}
            error={photos.error}
          />
          <FeaturedField
            checked={fields.featured}
            onChange={(featured) => set({ featured })}
            disabled={saving}
            full={featuredFull}
          />
        </FormSection>

        <FormSection title="Links and contact">
          <ClubLinksFields
            values={fields.socialLinks}
            onChange={setLink}
            disabled={saving}
            error={errors.social}
          />
        </FormSection>

        {/* White on desktop, where the header keeps the pink one. */}
        <Button
          type="submit"
          size="lg"
          disabled={saving || photos.busy}
          className="lg:mt-3 lg:self-start lg:bg-white! lg:hover:bg-haze-100!"
        >
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </form>

      <Toast
        message={errors.general ?? null}
        onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
      />
      <Toast message={saved || null} tone="success" onDismiss={() => setSaved("")} />
    </>
  );
}
