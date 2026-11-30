import type { Metadata } from "next";
import Link from "next/link";
import { ContactDetails, LegalPage, LegalSection } from "@/components/LegalPage";
import { COMPANY, DIVISION_OF, LEGAL_UPDATED } from "@/lib/company";
import { PLAN_MIN_MONTHS } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Refund Policy",
  description: `How cancellations and refunds work for projects with ${COMPANY.brand}.`,
  alternates: { canonical: `${SITE_URL}/refund-policy` },
};

export default function RefundPolicyPage() {
  const email = <a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a>;

  return (
    <LegalPage title="Refund Policy" updated={LEGAL_UPDATED}>
      <LegalSection title="Overview">
        <p>
          This policy explains how cancellations and refunds work for projects with {COMPANY.brand},{" "}
          {DIVISION_OF}. For builds, it matches the cancellation terms in the Scope Lock Agreement you sign. It is part of
          our <Link href="/terms">Terms of Service</Link>.
        </p>
      </LegalSection>

      <LegalSection title="If you cancel before your build starts">
        <p>
          You receive a full refund of the amounts you’ve paid, minus a 10% scoping and administration fee.
        </p>
      </LegalSection>

      <LegalSection title="If you cancel after your build starts">
        <p>
          The deposit is non-refundable, and the work completed is invoiced at a pro-rata day rate.
        </p>
      </LegalSection>

      <LegalSection title="If we miss the 30-day delivery date">
        <p>
          If we miss your delivery date for reasons attributable solely to us, you receive an additional 30 days of
          support at no cost, as set out in your agreement.
        </p>
      </LegalSection>

      <LegalSection title="Production Readiness Review">
        <p>
          If you cancel before we start the review, you receive a full refund. The review starts when we first use the
          access you give us. After that, the fee is non-refundable.
        </p>
      </LegalSection>

      <LegalSection title="Managed Systems plans">
        <p>
          Plans have a {PLAN_MIN_MONTHS}-month minimum. After that you can cancel anytime in your portal, or by emailing{" "}
          {email}, and the plan ends at the end of the month you’ve paid for. Monthly charges already billed aren’t
          refunded.
        </p>
      </LegalSection>

      <LegalSection title="Support add-on">
        <p>
          You can cancel the optional support add-on at any time by emailing {email}. Cancellation stops charges from
          your next billing date; monthly charges already billed aren’t refunded.
        </p>
      </LegalSection>

      <LegalSection title="Third-party tools">
        <p>
          Subscriptions you pay directly to third-party providers (for example your CRM, hosting, or domain) are
          subject to those providers’ own refund policies.
        </p>
      </LegalSection>

      <LegalSection title="How to request a refund">
        <p>
          Email {email} with your reference number (it starts with “SL-” or “RR-”) and the email address you signed up with.
          Approved refunds are returned to your original payment method through Stripe. Banks typically take 5–10
          business days to post them.
        </p>
        <p>If you have a problem with a charge, please contact us before disputing it with your bank.</p>
        <ContactDetails />
      </LegalSection>
    </LegalPage>
  );
}
