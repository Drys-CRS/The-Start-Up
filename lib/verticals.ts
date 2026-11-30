// The kinds of firm we write to by name. One page each, at /for/<slug>.
//
// `rule` is the one legal or professional duty each page mentions. Every
// statement in it comes from the page it links to, checked on 30 November 2026.
// Check the source again before changing one. The limits matter as much as the
// duty: many small insurance agencies, for example, are exempt. These pages
// never say that what we do makes a firm compliant.

export type Vertical = {
  slug: string;
  /** In a sentence: "for insurance agencies". */
  plural: string;
  title: string;
  headline: string;
  intro: string;
  situations: { tool: string; risk: string }[];
  rule: { title: string; body: string; sourceLabel: string; sourceUrl: string };
  build: string;
};

export const VERTICALS: Vertical[] = [
  {
    slug: "insurance-agencies",
    plural: "insurance agencies and brokers",
    title: "For insurance agencies and brokers",
    headline: "Your clients' policies and claims, in tools that are safe to use.",
    intro:
      "Agencies run on policy details, claims and renewal dates. When those move into a tool someone built to save time, it needs the same care as your agency system. We check it, fix it and keep it running.",
    situations: [
      { tool: "A renewals tracker built in a no-code app", risk: "Anyone with the link may be able to open it." },
      { tool: "A quote form on your website", risk: "Answers can end up in a spreadsheet nobody is watching." },
      { tool: "A client portal built with AI", risk: "One client may be able to open another's documents." },
    ],
    rule: {
      title: "Your state may require a security program",
      body:
        "Many state insurance data security laws follow a model from the National Association of Insurance Commissioners (NAIC). It requires businesses licensed under state insurance law to keep a written security program, and to choose outside service providers with care. The model exempts firms with fewer than 10 employees, counting contractors, from running the program. Each state decides whether to adopt the model and can change it, so check your own state's rules.",
      sourceLabel: "NAIC Insurance Data Security Model Law (#668)",
      sourceUrl: "https://content.naic.org/sites/default/files/model-law-668.pdf",
    },
    build: "A renewals pipeline, a client intake form or a claims tracker that fits how your agency works.",
  },
  {
    slug: "accounting-firms",
    plural: "accounting and tax firms",
    title: "For accounting and tax firms",
    headline: "Tax records need more than a tool that works.",
    intro:
      "Returns, bank details and Social Security numbers pass through your firm every season. If any of it lives in a tool you built or bought, someone should check who can reach it. We check it, fix it and keep it running.",
    situations: [
      { tool: "A document upload page for clients", risk: "Files may be stored where anyone can open them." },
      { tool: "A return tracker shared across the firm", risk: "Seasonal staff may still have access months later." },
      { tool: "An AI tool that reads client documents", risk: "Client data may be going to services nobody has checked." },
    ],
    rule: {
      title: "You're required to have a written security plan",
      body:
        "The IRS says federal law requires tax and accounting professionals to create and maintain a Written Information Security Plan. It also lists what the Federal Trade Commission requires as part of that plan. This includes testing your safeguards, and choosing service providers that can keep client data safe. The review's report and our monthly checks can help you keep records for your plan. They don't replace it.",
      sourceLabel: "IRS news release IR-2026-92, August 18, 2026",
      sourceUrl:
        "https://www.irs.gov/newsroom/irs-security-summit-remind-tax-pros-they-need-a-written-information-security-plan-to-protect-client-data",
    },
    build: "A secure document intake, a return tracker or a client onboarding flow that fits how your firm works.",
  },
  {
    slug: "law-firms",
    plural: "law firms",
    title: "For law firms",
    headline: "Client confidences deserve more than a quick build.",
    intro:
      "Intake forms, matter trackers and document tools hold things your clients told you in confidence. If one was built quickly, someone should check who can see what's inside. We check it, fix it and keep it running.",
    situations: [
      { tool: "An intake form for new clients", risk: "Answers may be emailed or stored without protection." },
      { tool: "A matter tracker built in a spreadsheet app", risk: "Everyone may be able to see every matter." },
      { tool: "An AI assistant for case documents", risk: "Privileged material may be leaving the firm." },
    ],
    rule: {
      title: "Lawyers must make reasonable efforts to protect client information",
      body:
        "The American Bar Association's Model Rule 1.6(c) says: \"A lawyer shall make reasonable efforts to prevent the inadvertent or unauthorized disclosure of, or unauthorized access to, information relating to the representation of a client.\" Each state adopts its own version of the rules, so check yours. Deciding what's reasonable for your firm is up to you, not us.",
      sourceLabel: "ABA Model Rule 1.6: Confidentiality of Information",
      sourceUrl:
        "https://www.americanbar.org/groups/professional_responsibility/publications/model_rules_of_professional_conduct/rule_1_6_confidentiality_of_information/",
    },
    build: "A confidential intake, a matter tracker or a document workflow that fits how your firm works.",
  },
];
