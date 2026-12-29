import type { ReactNode } from "react";
import { Mail } from "lucide-react";
import Link from "next/link";
import LegalContents from "@/app/components/legal/LegalContents";
import { sectionId } from "@/app/components/legal/section-id";
import BackButton from "@/app/components/ui/BackButton";
import Button from "@/app/components/ui/Button";
import { chipClasses } from "@/app/components/ui/FilterChip";
import Page from "@/app/components/ui/Page";

// Shared building blocks for the static legal pages (/privacy-policy,
// /terms-of-service), so both read as one document style.

const DOCUMENTS = [
  { label: "Terms", title: "Terms of service", href: "/terms-of-service" },
  { label: "Privacy", title: "Privacy policy", href: "/privacy-policy" },
] as const;

const reading = "space-y-3 text-[17px] leading-[1.6] text-haze-100 lg:text-[19px]";

export function LegalPage({
  title,
  lastUpdated,
  sectionTitles,
  intro,
  children,
}: {
  title: (typeof DOCUMENTS)[number]["title"];
  lastUpdated: string;
  /** In order: entry i names `<Section number={i + 1}>`. */
  sectionTitles: string[];
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <Page className="page-width pt-2.5 pb-7 lg:pt-7 lg:pb-20">
      <div className="lg:flex lg:items-end lg:justify-between lg:gap-8">
        <div className="-ml-2.5 flex items-center gap-1 lg:ml-0">
          <BackButton className="h-11 w-11 flex-none lg:hidden" />
          <h1 className="font-display text-xl leading-tight font-bold lg:text-[52px] lg:leading-[1.05] lg:font-black">
            {title}
          </h1>
        </div>
        <nav aria-label="Terms and privacy" className="mt-4 flex gap-2 lg:mt-0">
          {DOCUMENTS.map((doc) => (
            <Link
              key={doc.href}
              href={doc.href}
              aria-current={doc.title === title ? "page" : undefined}
              className={`flex items-center ${chipClasses(doc.title === title)}`}
            >
              {doc.label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="mt-4 text-base text-haze-200 lg:mt-3.5 lg:text-[17px]">
        Last updated {lastUpdated}
      </p>
      <div className="lg:mt-9 lg:flex lg:items-start lg:gap-[72px]">
        <LegalContents titles={sectionTitles} />
        <div className="mt-7 min-w-0 flex-1 lg:mt-0 lg:max-w-[760px]">
          <div className={reading}>{intro}</div>
          {children}
        </div>
      </div>
    </Page>
  );
}

export function Section({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section id={sectionId(number)} className="mt-[30px] scroll-mt-6 lg:mt-11">
      <h2 className="font-display text-[19px] leading-tight font-bold lg:text-[25px]">
        {number}. {title}
      </h2>
      <div className={`mt-3 ${reading}`}>{children}</div>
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

export function ContactCard({ email }: { email: string }) {
  return (
    <Button tone="ghost" href={`mailto:${email}`}>
      <Mail className="h-5 w-5" aria-hidden="true" />
      Email
    </Button>
  );
}
