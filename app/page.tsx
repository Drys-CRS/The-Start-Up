import type { Metadata } from "next";
import OfferPage from "@/components/OfferPage";
import { getFaqs } from "@/lib/faqs";
import { COMPANY } from "@/lib/company";
import { PLANS, PLAN_MIN_MONTHS, WARRANTY_DAYS, priceFor, usd } from "@/lib/pricing";
import { SITE_URL as siteUrl } from "@/lib/site";

const title = "We Build, Secure and Run Business Systems";
const description =
  "We review and secure the tools you already use, build new ones in 30 days, and look after them every month. Fixed prices. For firms trusted with client records.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    url: "/",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "The Start Up" }],
  },
  twitter: {
    // Must be repeated: a page-level twitter block replaces the layout's, so
    // omitting card silently downgrades the preview to the small "summary" card.
    card: "summary_large_image",
    title,
    description,
  },
  alternates: {
    canonical: siteUrl,
  },
};

function buildJsonLd() {
  const build = priceFor("promo");
  const review = priceFor("review");
  return {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "The Start Up",
      publisher: { "@id": `${siteUrl}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "The Start Up",
      parentOrganization: { "@type": "Organization", name: COMPANY.legalName },
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/logo-light.png`,
        width: 1920,
        height: 1080,
      },
      description,
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "sales",
        availableLanguage: ["English"],
      },
    },
    {
      "@type": "Service",
      "@id": `${siteUrl}/#service`,
      name: "Business systems: built, secured and run",
      provider: { "@id": `${siteUrl}/#organization` },
      areaServed: "US",
      description,
      offers: [
        {
          "@type": "Offer",
          name: review.name,
          price: String(review.total),
          priceCurrency: "USD",
          url: `${siteUrl}/readiness-review`,
          description: "A one-week security and reliability review of a tool you already have. We also fix the critical findings that can be fixed in that week.",
        },
        {
          "@type": "Offer",
          name: build.name,
          price: String(build.total),
          priceCurrency: "USD",
          url: `${siteUrl}/#build`,
          description: `One core workflow built in 30 days, with a ${WARRANTY_DAYS}-day warranty. Paid in three stages: ${usd(build.deposit)} to start, ${usd(build.mvp)} on MVP plan approval and ${usd(build.balance)} on delivery. A monthly plan is required from delivery, from ${usd(PLANS.managed.monthlyUsd)} a month with a ${PLAN_MIN_MONTHS}-month minimum.`,
        },
        ...Object.values(PLANS).map(p => ({
          "@type": "Offer",
          name: `${p.name} plan`,
          url: `${siteUrl}/managed-systems`,
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: String(p.monthlyUsd),
            priceCurrency: "USD",
            unitCode: "MON",
          },
        })),
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: getFaqs().map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: {
          "@type": "Answer",
          text: a,
        },
      })),
    },
  ],
  };
}

export default function Page() {
  const jsonLd = buildJsonLd();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <OfferPage />
    </>
  );
}
