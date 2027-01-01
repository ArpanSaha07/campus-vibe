import { Check, Facebook, Globe, Instagram, Link, Linkedin, Mail, type LucideIcon } from 'lucide-react';
import FormField, { IconInput, selectClasses } from '@/app/components/ui/FormField';
import { useClubCategories } from '@/app/hooks/useClubCategories';
import type { ClubSocialLinks } from '@/app/types';

// The fields Start a club page and the club editor share, so the two cannot drift.

/**
 * `full` means no place is left for this club, which the server enforces too. A
 * box ticked before that was known can still be unticked.
 */
export function FeaturedField({
  checked,
  onChange,
  disabled,
  full,
}: {
  checked: boolean;
  onChange: (featured: boolean) => void;
  disabled: boolean;
  full: boolean;
}) {
  return (
    <div className="border-t border-night-600 pt-5">
      <label
        htmlFor="featured"
        className={`flex min-h-6 items-center gap-3.5 font-semibold ${
          full && !checked ? 'cursor-not-allowed text-haze-200' : 'cursor-pointer'
        }`}
      >
        <span className="relative h-6 w-6 flex-none">
          <input
            type="checkbox"
            id="featured"
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            disabled={disabled || (full && !checked)}
            aria-describedby="featured-hint"
            className="peer block h-6 w-6 cursor-pointer appearance-none rounded-md border-2 border-neon-lavender bg-night-700 checked:border-neon-yellow checked:bg-neon-yellow disabled:cursor-not-allowed disabled:opacity-50"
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
        {full
          ? 'Maximum reached. Contact the platform admin if you want to show your club on the homepage.'
          : 'Show this club under Featured clubs on the homepage.'}
      </p>
    </div>
  );
}

export function ClubCategorySelect({
  value,
  onChange,
  disabled,
  invalid,
}: {
  value: string | null;
  onChange: (slug: string | null) => void;
  disabled: boolean;
  invalid: boolean;
}) {
  const { categories, failed } = useClubCategories();
  return (
    <select
      id="category"
      name="category"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
      disabled={disabled || categories === null}
      aria-required="true"
      aria-invalid={invalid}
      className={selectClasses}
    >
      <option value="">
        {failed
          ? "Categories didn't load. Refresh the page."
          : categories === null
            ? 'Loading categories…'
            : 'Select a category'}
      </option>
      {(categories ?? []).map((category) => (
        <option key={category.slug} value={category.slug}>
          {category.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Whole links, except Instagram: the server puts instagram.com in front of the
 * handle (`WebLinks.normaliseInstagram`). A club's LinkedIn can be a /company/,
 * /school/ or /groups/ page, so it has no handle to ask for.
 */
const LINKS: {
  key: Exclude<keyof ClubSocialLinks, 'email'>;
  label: string;
  Icon: LucideIcon;
  placeholder: string;
}[] = [
  { key: 'instagram', label: 'Instagram', Icon: Instagram, placeholder: 'yourclub' },
  { key: 'website', label: 'Website', Icon: Globe, placeholder: 'https://' },
  { key: 'facebook', label: 'Facebook', Icon: Facebook, placeholder: 'https://facebook.com/' },
  { key: 'linkedin', label: 'LinkedIn', Icon: Linkedin, placeholder: 'https://linkedin.com/' },
  { key: 'linktree', label: 'Linktree', Icon: Link, placeholder: 'https://linktr.ee/' },
];

/** Each input is named `social_` and its key, which is what `onChange` reads. */
export function ClubLinksFields({
  values,
  onChange,
  emailRequired = false,
  disabled,
  error,
}: {
  values: ClubSocialLinks;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  emailRequired?: boolean;
  disabled: boolean;
  /** One message for six fields, so it says which one it means. */
  error?: string;
}) {
  return (
    <>
      {error && (
        <p data-form-error tabIndex={-1} className="text-neon-red">
          {error}
        </p>
      )}
      <FormField
        label="Contact email"
        htmlFor="social_email"
        required={emailRequired && 'star'}
        optional={!emailRequired}
      >
        <IconInput
          Icon={Mail}
          type="email"
          id="social_email"
          name="social_email"
          value={values.email}
          onChange={onChange}
          disabled={disabled}
          aria-required={emailRequired}
        />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        {LINKS.map(({ key, label, Icon, placeholder }) => (
          <FormField key={key} label={label} htmlFor={`social_${key}`} optional>
            <IconInput
              Icon={Icon}
              type={key === 'instagram' ? 'text' : 'url'}
              id={`social_${key}`}
              name={`social_${key}`}
              value={values[key]}
              onChange={onChange}
              placeholder={placeholder}
              disabled={disabled}
            />
          </FormField>
        ))}
      </div>
    </>
  );
}
