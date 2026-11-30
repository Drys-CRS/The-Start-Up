import Link from "next/link";
import { Menu } from "lucide-react";
import WordMark from "./WordMark";

const LINKS = [
  { href: "/readiness-review", label: "Readiness Review" },
  { href: "/#build", label: "30-Day Build" },
  { href: "/managed-systems", label: "Managed Systems" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/status", label: "Client sign-in" },
];

// The header on the home, offer and industry pages. The phone menu is a
// <details> element, so it works without JavaScript. The theme button is fixed
// to the top right of every page, which is what the right padding is for.
export default function SiteNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-slate-50/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 pl-5 pr-16">
        <Link href="/" aria-label="The Start Up home" className="flex-none">
          <WordMark />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {LINKS.map(l => (
            <Link key={l.href} href={l.href}
              className="text-sm font-medium text-slate-600 hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-400">
              {l.label}
            </Link>
          ))}
        </nav>

        <details className="relative lg:hidden">
          <summary aria-label="Menu"
            className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 [&::-webkit-details-marker]:hidden">
            <Menu className="h-5 w-5" />
          </summary>
          <nav aria-label="Main" className="absolute right-0 top-12 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
            {/* Plain links: a full page load is what closes the menu. */}
            {LINKS.map(l => (
              <a key={l.href} href={l.href}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                {l.label}
              </a>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
