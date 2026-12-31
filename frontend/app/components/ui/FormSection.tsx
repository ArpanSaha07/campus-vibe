import type { ReactNode } from "react";
import SectionTitle from "@/app/components/ui/SectionTitle";

/** One group of fields: a panel on desktop, a plain group on a phone. */
export default function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5 lg:rounded-card lg:bg-night-800 lg:p-8 lg:[&_[aria-pressed=false]]:bg-night-600 lg:[&_[aria-pressed=false]:hover]:bg-night-500">
      <div>
        <SectionTitle size="md">{title}</SectionTitle>
        {description && <p className="mt-1 text-haze-200">{description}</p>}
      </div>
      {children}
    </section>
  );
}
