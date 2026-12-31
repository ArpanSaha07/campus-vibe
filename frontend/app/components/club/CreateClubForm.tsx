'use client';

import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import InterestPicker from '@/app/components/profile/edit/InterestPicker';
import Button from '@/app/components/ui/Button';
import FormField, { inputClasses, textareaClasses } from '@/app/components/ui/FormField';
import FormSection from '@/app/components/ui/FormSection';
import PreviewForm from '@/app/components/ui/PreviewForm';
import Toast from '@/app/components/ui/Toast';
import { MAX_PHOTOS, useCreateClubForm } from '@/app/hooks/useCreateClubForm';
import { useInterestCatalogue } from '@/app/hooks/useInterestCatalogue';
import { revalidateClubs } from '@/app/lib/actions/revalidate';
import { useAuth } from '@/app/lib/auth-context';
import { useManagedClubs } from '@/app/lib/managed-clubs-context';
import { isAdmin } from '@/app/lib/user';
import { ClubCategorySelect, ClubLinksFields } from './ClubFields';
import { ClubFormErrorBoundary } from './ClubFormErrorBoundary';
import { LogoField, PhotosField } from './ClubPictureFields';
import ClubPreview from './ClubPreview';

/**
 * Start a club page: the only form a club comes from.
 *
 * It goes to the platform admins for review, with its pictures, and approving it
 * creates the club and makes the sender its owner. A platform admin fills in the
 * same form and gets the club at once, so for them there is no reviewer to
 * write to and the contact email is required (ADR-004).
 *
 * Anyone can ask to be Promoted. Only an admin's own tick takes effect: approving
 * a proposal does not promote the club.
 */
export default function CreateClubForm() {
  const router = useRouter();
  const { user } = useAuth();
  const { refresh } = useManagedClubs();
  const admin = isAdmin(user);
  const { interests: catalogue } = useInterestCatalogue();

  const {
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
  } = useCreateClubForm(
    admin ? 'create' : 'propose',
    async ({ createdClubId, picturesMissing }) => {
      if (!createdClubId) {
        router.push(`/create-club/sent${picturesMissing ? '?pictures=missing' : ''}`);
        return;
      }
      // Without these the club is missing from the Manage links and, for five
      // minutes, from /clubs.
      refresh();
      await revalidateClubs();
      router.push(`/manage/${createdClubId}`);
    },
  );

  const preview = (
    <ClubPreview
      name={formData.name}
      logo={logoPreview}
      cover={photoPreviews[0]}
      interests={formData.interests.map(
        (slug) => catalogue?.find((interest) => interest.slug === slug)?.label ?? slug,
      )}
    />
  );
  const submitLabel = isSubmitting
    ? admin
      ? 'Creating…'
      : 'Sending…'
    : admin
      ? 'Create club'
      : 'Send for review';

  return (
    <ClubFormErrorBoundary>
      <PreviewForm
        title="Start a club page"
        intro={
          admin
            ? 'Tell us about the club. The page goes live right away and you run it.'
            : 'Tell us about your club. A person on our team checks it, then the page goes live and you run it.'
        }
        backTo="/clubs"
        onSubmit={handleSubmit}
        preview={preview}
        actions={
          <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
            {submitLabel}
          </Button>
        }
      >
            <FormSection title="The club">
              <FormField label="Name" htmlFor="name" required="star" error={errors.name}>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  disabled={isSubmitting}
                  maxLength={100}
                  autoComplete="off"
                  aria-required="true"
                  aria-invalid={!!errors.name}
                  className={inputClasses}
                />
              </FormField>
              <FormField
                label="Description"
                htmlFor="description"
                required="star"
                error={errors.description}
                hint="What you do, and who should come. Up to 1,000 characters."
              >
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={5}
                  maxLength={1000}
                  disabled={isSubmitting}
                  aria-required="true"
                  aria-invalid={!!errors.description}
                  className={textareaClasses}
                />
              </FormField>
              <FormField
                label="Category"
                htmlFor="category"
                required="star"
                error={errors.category}
              >
                <ClubCategorySelect
                  value={formData.category}
                  onChange={setCategory}
                  disabled={isSubmitting}
                  invalid={!!errors.category}
                />
              </FormField>
            </FormSection>

            <FormSection title="Logo">
              <LogoField
                name={formData.name}
                preview={logoPreview}
                onPick={handleLogoChange}
                onRemove={removeLogo}
                disabled={isSubmitting}
                error={errors.logo}
              />
            </FormSection>

            <FormSection
              title="Photos"
              description={`Up to ${MAX_PHOTOS}. The first one goes across the top of your page.`}
            >
              <PhotosField
                previews={photoPreviews}
                max={MAX_PHOTOS}
                onPick={handlePhotosChange}
                onRemove={removePhoto}
                disabled={isSubmitting}
                error={errors.photos}
              />
              <div className="border-t border-night-600 pt-5">
                <label
                  htmlFor="featured"
                  className="flex min-h-6 cursor-pointer items-center gap-3.5 font-semibold"
                >
                  <span className="relative h-6 w-6 flex-none">
                    <input
                      type="checkbox"
                      id="featured"
                      checked={formData.featured}
                      onChange={(event) => setFeatured(event.target.checked)}
                      disabled={isSubmitting}
                      aria-describedby="featured-hint"
                      className="peer block h-6 w-6 cursor-pointer appearance-none rounded-md border-2 border-neon-lavender bg-night-700 checked:border-neon-yellow checked:bg-neon-yellow disabled:cursor-not-allowed"
                    />
                    <Check
                      aria-hidden="true"
                      strokeWidth={3}
                      className="pointer-events-none absolute inset-1 h-4 w-4 text-night-900 opacity-0 peer-checked:opacity-100"
                    />
                  </span>
                  Promoted
                </label>
                <p id="featured-hint" className="mt-1 pl-[38px] text-haze-200">
                  Show this club under Featured clubs on the homepage.
                </p>
              </div>
            </FormSection>

            <FormSection
              title="What is the club about?"
              description="Pick up to 8. We suggest the club to people who like the same things."
            >
              <InterestPicker selected={formData.interests} onChange={setInterests} max={8} />
            </FormSection>

            <FormSection title="Links and contact">
              <ClubLinksFields
                values={formData.socialLinks}
                onChange={handleInputChange}
                emailRequired={admin}
                disabled={isSubmitting}
                error={errors.social}
              />
            </FormSection>

            {!admin && (
              <FormSection title="Say hi to the reviewer">
                <FormField
                  label="Message"
                  htmlFor="message"
                  optional
                  error={errors.message}
                  hint="Who runs the club, and how we can tell it is real. Only the CampusVibe team reads this."
                >
                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={handleInputChange}
                    rows={4}
                    maxLength={2000}
                    disabled={isSubmitting}
                    aria-invalid={!!errors.message}
                    className={textareaClasses}
                  />
                </FormField>
              </FormSection>
            )}
      </PreviewForm>

        <Toast message={errors.general ?? null} onDismiss={dismissGeneralError} />
    </ClubFormErrorBoundary>
  );
}
