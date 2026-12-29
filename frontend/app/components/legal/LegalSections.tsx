import type { ReactNode } from "react";
import { Mail } from "lucide-react";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import Button from "@/app/components/ui/Button";

// Shared building blocks for the static legal pages (/privacy-policy,
// /terms-of-service), so both read as one document style.

export function LegalPage({
  title,
  lastUpdated,
  children,
}: {
  title: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <Page width="reading">
      <PageTitle>{title}</PageTitle>
      <p className="mt-3 text-haze-200">Last updated {lastUpdated}</p>
      {children}
    </Page>
  );
}

export function sectionId(number: number) {
  return `section-${number}`;
}

export function Section({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section
      id={sectionId(number)}
      className="scroll-mt-24 border-t border-night-500 pt-8 mt-8 first:border-t-0 first:pt-0 first:mt-0"
    >
      <h2 className="flex items-baseline gap-3 font-display text-xl leading-tight font-bold lg:text-2xl">
        <span className="text-neon-lavender">{number}</span>
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[17px] leading-relaxed text-haze-100">{children}</div>
    </section>
  );
}

export function Subsection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4 pt-2">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {children}
    </div>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 pl-1">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-neon-lavender" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// Titles are passed in order; entry i links to <Section number={i + 1}>.
export function TableOfContents({ titles }: { titles: string[] }) {
  return (
    <nav aria-labelledby="legal-contents" className="mt-8 rounded-card bg-night-800 p-5 sm:p-6">
      <h2 id="legal-contents" className="text-lg font-bold">
        Contents
      </h2>
      <ol className="mt-3 grid gap-x-6 sm:grid-cols-2">
        {titles.map((sectionTitle, index) => (
          <li key={sectionTitle}>
            <a
              href={`#${sectionId(index + 1)}`}
              className="flex min-h-11 items-center gap-2 text-base text-white hover:underline"
            >
              <span className="text-neon-lavender">{index + 1}</span>
              {sectionTitle}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ContactCard({ email }: { email: string }) {
  return (
    <Button tone="ghost" href={`mailto:${email}`}>
      <Mail className="h-5 w-5" aria-hidden="true" />
      Email
    </Button>
  );
}
