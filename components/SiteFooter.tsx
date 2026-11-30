import Link from "next/link";
import { VERTICALS } from "@/lib/verticals";
import { COMPANY, DIVISION_OF, addressOneLine, hasAddress } from "@/lib/company";

// Site-wide footer: legal entity, contact, and policy links on every page.
//
// The address and phone render only once they are set in lib/company, so an
// unfilled detail is absent rather than an empty line under the copyright.
export default function SiteFooter() {
  const link = "hover:text-teal-600 dark:hover:text-teal-400 transition-colors";
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-5 py-6 text-xs text-slate-500 dark:text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-center lg:flex-row lg:items-start lg:text-left">
        <div className="space-y-1">
          <p>
            © {new Date().getFullYear()} {COMPANY.legalName}. {COMPANY.brand} is {DIVISION_OF}.
          </p>
          {hasAddress() && <p>{addressOneLine()}</p>}
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 lg:max-w-2xl lg:justify-end" aria-label="Footer">
          {COMPANY.phone && (
            <a href={`tel:${COMPANY.phoneHref || COMPANY.phone}`} className={link}>
              {COMPANY.phone}
            </a>
          )}
          <a href={`mailto:${COMPANY.supportEmail}`} className={link}>{COMPANY.supportEmail}</a>
          <Link href="/readiness-review" className={link}>Readiness Review</Link>
          <Link href="/managed-systems" className={link}>Managed Systems</Link>
          {VERTICALS.map(v => (
            <Link key={v.slug} href={`/for/${v.slug}`} className={link}>{v.title}</Link>
          ))}
          <Link href="/privacy" className={link}>Privacy</Link>
          <Link href="/terms" className={link}>Terms</Link>
          <Link href="/refund-policy" className={link}>Refunds</Link>
        </nav>
      </div>
    </footer>
  );
}
