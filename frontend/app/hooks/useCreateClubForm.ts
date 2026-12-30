'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { ClubFormData, ClubSocialLinks, FormErrors } from '@/app/types';
import {
  validateClubForm,
  validateImageFile,
  type ClubFormMode,
} from '@/app/lib/validators/clubValidator';
import {
  checkClubNameExists,
  createClubWithMedia,
} from '@/app/lib/services/clubService';
import { proposeClub, uploadProposalPictures } from '@/app/lib/club-creation-requests';
import { parseApiError } from '@/app/lib/auth-errors';
import { readPreview } from '@/app/lib/image-preview';

export interface UseCreateClubFormReturn {
  formData: ClubFormData;
  errors: FormErrors;
  isSubmitting: boolean;
  logoPreview: string | null;
  /** Same order as `formData.photos`. */
  photoPreviews: string[];
  handleInputChange: (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => void;
  handleLogoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  removeLogo: () => void;
  handlePhotosChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  removePhoto: (index: number) => void;
  handleSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  setCategory: (slug: string | null) => void;
  setInterests: (slugs: string[]) => void;
  setFeatured: (featured: boolean) => void;
  /** Clears the submission-level error, for the toast's dismiss control. */
  dismissGeneralError: () => void;
}

/**
 * What the form does on submit, decided by who is filling it in.
 *
 * `create` posts to the admin-only create endpoint and then chains the logo and
 * social links, both of which work now that the creating admin owns the club.
 * `propose` submits a proposal and its pictures for review and creates nothing. See
 * ADR-004.
 */
export type { ClubFormMode };

/** The most photos a club starts with. The server says the same for a proposal. */
export const MAX_PHOTOS = 5;

/** What a finished submission leaves for the page to act on. */
export interface ClubFormResult {
  /** Null when a proposal was sent and no club exists yet. */
  createdClubId: string | null;
  /** A proposal arrived without some of its pictures. */
  picturesMissing: boolean;
}

const EMPTY_FORM: ClubFormData = {
  name: '',
  description: '',
  logo: null,
  photos: [],
  category: null,
  interests: [],
  socialLinks: {
    email: '',
    website: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    linktree: '',
  },
  featured: false,
  message: '',
};

/**
 * @param mode which creation path this form is on — see {@link ClubFormMode}.
 * @param onSuccess told what was created, so the caller can decide where to send
 *   the user. It is awaited, and
 *   a rejection is surfaced as its own message rather than as a failed write —
 *   the typing says `Promise<void>` because every caller so far is async and
 *   dropping that promise is what BUG-047 was.
 */
export function useCreateClubForm(
  mode: ClubFormMode = 'create',
  onSuccess?: (result: ClubFormResult) => void | Promise<void>
): UseCreateClubFormReturn {
  const [formData, setFormData] = useState<ClubFormData>({ ...EMPTY_FORM });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);

  const formRef = useRef<HTMLFormElement | null>(null);
  const [refusals, setRefusals] = useState(0);

  // The button is a long way from the fields, so go to the first one that is
  // wrong. In an effect, because a control disabled while submitting cannot
  // take focus until the next render.
  useEffect(() => {
    if (refusals === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-error]')
      ?.focus();
  }, [refusals]);

  // Read through a ref so `handleSubmit` does not have to be rebuilt whenever
  // the caller passes a fresh inline arrow -- which is every render, since the
  // callback closes over the router. Callers used to get a stale-identity
  // dependency instead, and one of them shipped a second argument to a hook
  // whose bundled signature still took one: `onSuccess` was then the string
  // 'create', truthy, and calling it threw `onSuccess is not a function` on a
  // club that had in fact been created. The typeof guard below is what makes
  // that impossible rather than merely unlikely.
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const handleInputChange = useCallback(
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) => {
      const { name, value } = e.target;

      if (name.startsWith('social_')) {
        // Keyed off the type rather than `typeof formData.socialLinks`, which
        // reads as a value reference to the linter and had it demanding
        // `formData` as a dependency of a callback that never looks at it.
        const socialKey = name.replace('social_', '') as keyof ClubSocialLinks;
        setFormData((prev) => ({
          ...prev,
          socialLinks: {
            ...prev.socialLinks,
            [socialKey]: value,
          },
        }));
        if (errors.social) {
          setErrors((prev) => ({ ...prev, social: undefined }));
        }
      } else {
        setFormData((prev) => ({
          ...prev,
          [name]: value,
        }));
        if (errors[name as keyof FormErrors]) {
          setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
      }
    },
    [errors]
  );

  const handleLogoChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      // Emptied, or picking the same file again after removing it does nothing.
      e.target.value = '';
      if (!file) return;

      const validation = validateImageFile(file);
      if (!validation.valid) {
        setErrors((prev) => ({
          ...prev,
          logo: validation.error,
        }));
        return;
      }

      setFormData((prev) => ({ ...prev, logo: file }));
      // Not awaited: the handler stays synchronous so the error clear below
      // runs in the same tick it always did. The preview lands when it lands.
      readPreview(file).then(setLogoPreview);
      if (errors.logo) {
        setErrors((prev) => ({ ...prev, logo: undefined }));
      }
    },
    [errors]
  );

  const removeLogo = useCallback(() => {
    setFormData((prev) => ({ ...prev, logo: null }));
    setLogoPreview(null);
  }, []);

  const handlePhotosChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const picked = Array.from(e.target.files ?? []);
      e.target.value = '';

      const usable = picked.filter((file) => validateImageFile(file).valid);
      const refused = picked.find((file) => !validateImageFile(file).valid);
      const added = usable.slice(0, MAX_PHOTOS - formData.photos.length);
      const problem = refused
        ? `${refused.name}: ${validateImageFile(refused).error}`
        : added.length < usable.length
          ? `A club can start with ${MAX_PHOTOS} photos, so the rest were left out`
          : undefined;
      setErrors((prev) => ({ ...prev, photos: problem }));

      const previews = await Promise.all(added.map(readPreview));
      // Together, or a preview could sit beside another photo's remove button.
      setFormData((prev) => ({ ...prev, photos: [...prev.photos, ...added] }));
      setPhotoPreviews((prev) => [...prev, ...previews]);
    },
    [formData.photos.length]
  );

  const removePhoto = useCallback((index: number) => {
    const others = (_: unknown, i: number) => i !== index;
    setFormData((prev) => ({ ...prev, photos: prev.photos.filter(others) }));
    setPhotoPreviews((prev) => prev.filter(others));
    setErrors((prev) => ({ ...prev, photos: undefined }));
  }, []);

  const setCategory = useCallback((slug: string | null) => {
    setFormData((prev) => ({ ...prev, category: slug }));
    setErrors((prev) => ({ ...prev, category: undefined }));
  }, []);

  const setInterests = useCallback((slugs: string[]) => {
    setFormData((prev) => ({ ...prev, interests: slugs }));
  }, []);

  const setFeatured = useCallback((featured: boolean) => {
    setFormData((prev) => ({ ...prev, featured }));
  }, []);

  const dismissGeneralError = useCallback(() => {
    setErrors((prev) => ({ ...prev, general: undefined }));
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      formRef.current = e.currentTarget;

      setIsSubmitting(true);
      let createdClubId: string | null = null;
      let picturesMissing = false;

      try {
        const newErrors = await validateClubForm(formData, checkClubNameExists, mode);
        // Here and not in validateClubForm, which the club editor shares: a club
        // from before this rule can still be edited without picking one.
        if (!formData.category) newErrors.category = 'Pick a category';
        setErrors(newErrors);

        if (Object.keys(newErrors).length > 0) {
          setRefusals((count) => count + 1);
          return;
        }

        if (mode === 'create') {
          // The club is created first, then the logo and links are attached to
          // it — both address /clubs/{id}, so they cannot go in the same
          // request. If one of them fails the club still exists and the caller
          // owns it, which is why the message below says so rather than
          // implying nothing happened.
          const club = await createClubWithMedia(
            {
              name: formData.name,
              description: formData.description,
              category: formData.category,
              interests: formData.interests,
              // The same address the links carry, seeding the club's own
              // recovery channel in the create call itself -- the links follow
              // in a PUT, and the two are independent from then on.
              officialEmail: formData.socialLinks.email,
              featured: formData.featured,
            },
            {
              logo: formData.logo,
              photos: formData.photos,
              socialLinks: formData.socialLinks,
            }
          );
          createdClubId = club.clubId;
        } else {
          // Creates no club. An admin approving this is what creates one, and
          // installs the requester as its owner.
          const proposal = await proposeClub({
            name: formData.name,
            description: formData.description,
            category: formData.category,
            interests: formData.interests,
            message: formData.message,
            // Unlike the admin path, the links ride along with the proposal
            // rather than being a follow-up call.
            socialLinks: formData.socialLinks,
            featured: formData.featured,
          });
          picturesMissing = !(await uploadProposalPictures(
            proposal.id,
            formData.logo,
            formData.photos
          ));
        }

        setFormData({ ...EMPTY_FORM });
        setLogoPreview(null);
        setPhotoPreviews([]);
        setErrors({});
      } catch (error) {
        console.error('Error creating club:', error);
        // Through parseApiError, not error.message: ApiError carries the raw
        // response body, so the message a user saw was a line of JSON. The
        // fallback is per mode because the two failures are not the same
        // event -- a proposal that fails created nothing, while a create that
        // fails after the POST leaves a club the caller already owns.
        setErrors({
          general: parseApiError(
            error,
            mode === 'create'
              ? "The club couldn't be created. Nothing was saved unless the club already appears under Manage — check there before trying again."
              : "Your proposal couldn't be submitted. Nothing was saved, so try again.",
          ),
        });
        return;
      } finally {
        setIsSubmitting(false);
      }

      // Outside the write's own try on purpose. This callback navigates,
      // refreshes the managed-clubs list and revalidates a cache tag -- all
      // after the write has succeeded. Sharing the write's catch was BUG-045:
      // the form said the club could not be created while sitting on top of a
      // club that had been.
      //
      // But it needs a catch of its own. The callback is async, so simply
      // calling it drops the promise: a rejection became an unhandled rejection
      // and the user was left on a form this function had already blanked, with
      // nothing said at all -- the silent reset the rebuild set out to remove,
      // reintroduced through the back door. Awaiting it here means the failure
      // is reported as what it is, which is different from the write failing:
      // the club exists and the caller owns it. (BUG-047)
      const callback = onSuccessRef.current;
      if (typeof callback === 'function') {
        try {
          await callback({ createdClubId, picturesMissing });
        } catch (error) {
          console.error('Error after creating club:', error);
          setErrors({
            general:
              createdClubId === null
                ? 'Your proposal was submitted, but this page could not finish updating. Reload to see where it got to.'
                : 'Your club was created, but we could not open its dashboard. You will find it under Manage.',
          });
        }
      }
    },
    [formData, mode]
  );

  return {
    formData,
    errors,
    isSubmitting,
    logoPreview,
    photoPreviews,
    handleInputChange,
    handleLogoChange,
    removeLogo,
    handlePhotosChange,
    removePhoto,
    handleSubmit,
    setCategory,
    setInterests,
    setFeatured,
    dismissGeneralError,
  };
}
