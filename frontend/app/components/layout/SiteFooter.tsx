import Image from "next/image";
import Link from "next/link";
import { FOOTER_LINKS } from "@/app/components/layout/footer-links";

/** Desktop only: on a phone these links are in the You menu. */
export default function SiteFooter() {
  return (
    <footer className="hidden bg-night-950 font-outfit lg:block">
      <div className="mx-auto flex h-[110px] max-w-[1440px] items-center gap-8 px-12">
        <Image
          src="/campus-vibe-logo-lavender-pop.webp"
          alt="CampusVibe"
          width={157}
          height={38}
          className="h-[38px] w-auto"
        />
        <span className="text-haze-200">Find your vibe</span>
        <nav aria-label="Footer" className="ml-auto flex gap-7">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center font-semibold text-white hover:text-neon-yellow"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
