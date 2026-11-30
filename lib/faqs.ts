import { ADVANCED, BUSINESS_HOURS, PLANS, PLAN_MIN_MONTHS, WARRANTY_DAYS, priceFor, usd } from "@/lib/pricing";

// Plain-language answers, straight punctuation, no em dashes. Facts here are
// load-bearing: the prices and the payment milestones must match the sign page,
// checkout and the agreement, so the money comes from lib/pricing rather than
// being typed out again here.
export function getFaqs() {
  return FAQ_LIST(priceFor("promo"));
}

const FAQ_LIST = (p: ReturnType<typeof priceFor>) => [
  {
    q: "Do I have to get on a call?",
    a: "No. You can book a Readiness Review or start a build online, and the prices are on this page. Only Advanced starts with a call, because we need to see your systems before we can scope the work.",
  },
  {
    q: "We already have a tool. Can you make it safe?",
    a: `Yes, that is the Production Readiness Review: ${usd(priceFor("review").total)}, paid upfront. In one week, starting once we have access, we review the tool's security and reliability. We also fix the critical findings we can fix in that week without rebuilding it. Anything bigger is in your report with a fixed price. It is not a penetration test, a certification or legal advice.`,
  },
  {
    q: "Will this make us compliant?",
    a: "No. We can lower your risk, and our reports can help with your own records, but we don't certify you or decide which rules apply to your firm. Your lawyer or compliance adviser should do that.",
  },
  {
    q: "What does \"shipped in 30 days\" actually mean?",
    a: "A working system your team is using, doing the job it was built for. Not a demo and not a prototype. The 30 days start when your Build Plan is signed and the first payment lands, so the date on the agreement is a real date.",
  },
  {
    q: "What if it's not done in 30 days?",
    a: "If we miss and the reason sits with us, the first month of your plan is free. That is written into the agreement before anyone starts building.",
  },
  {
    q: "Do we own what you build?",
    a: "Yes. Once the final payment clears, the system, the data and the documentation are yours. The only exception is our own reusable internal tooling, which stays ours. Your application is entirely yours.",
  },
  {
    q: "What does it cost?",
    a:
      `One build fee of ${usd(p.total)}.` +
      ` A payment plan is included at no extra cost: ${usd(p.deposit)} to start, ${usd(p.mvp)} once you approve the MVP plan, ${usd(p.balance)} on delivery. Every build also comes with a monthly plan that starts at delivery: ${Object.values(PLANS).map(x => `${x.name} at ${usd(x.monthlyUsd)} a month`).join(" or ")}, with a ${PLAN_MIN_MONTHS}-month minimum. Nothing monthly is charged before delivery, and you pay for third-party tools at cost.`,
  },
  {
    q: "We do not want to replace our systems. Can you just connect them?",
    a:
      `Yes, that is the Advanced option: ${usd(priceFor("advanced").total)} for the engagement, ${usd(priceFor("advanced").deposit)} to start and ${usd(priceFor("advanced").balance)} on handover. ` +
      "You keep the systems you already run. We map how they connect, work out where AI genuinely helps in your workflow rather than where it demos well, and build that layer. " +
      "It starts with a scoping call, and we need access to the systems you want connected, or someone on your side who can grant it. " +
      ADVANCED.caveat,
  },
  {
    q: "What platforms do you build on?",
    a: "We pick per build. For pipeline work that means whichever platform your team will adopt fastest and that handles the automations you need. For portals, booking systems and dashboards, whatever the requirement calls for. We are not tied to a vendor and you are not locked in, because you own the result either way.",
  },
  {
    q: "What does the monthly plan cover?",
    a: `Hosting on our standard setup, security updates, backups, a monthly security check you can see in your portal, fixes when the AI models or APIs it uses change, and a set number of improvements: ${Object.values(PLANS).map(x => `${x.improvementsPerMonth} a month on ${x.name}`).join(", ")}. An improvement is one small, self-contained change, and anything bigger is quoted first. ${Object.values(PLANS).map(x => `${x.name}: ${x.responseLabel.charAt(0).toLowerCase()}${x.responseLabel.slice(1)}`).join(". ")}. Reply times count business hours only: ${BUSINESS_HOURS.label}. There is no out-of-hours cover.`,
  },
  {
    q: "What if something we paid for doesn't work?",
    a: `For ${WARRANTY_DAYS} days after delivery we fix it free. The warranty covers faults in what we delivered. It does not cover new features, or problems caused by changes somebody else made.`,
  },
  {
    q: "How complex can the system be?",
    a: "The 30-day build covers one well-defined core workflow. Anything that cannot be built and properly tested in that time goes into a phased roadmap, which we scope and hand over with the system. Plenty of clients run a second or third phase later.",
  },
  {
    q: "Do you integrate with our existing tools?",
    a: "Yes. Your build includes the integrations your core workflow actually needs, usually email, calendar, an enrichment tool or an existing CRM. We use the platform's native integrations where they exist and direct API connections where they do not. Bigger or unusual integrations get scoped in your Build Plan so the cost is known upfront.",
  },
  {
    q: "We already have a CRM. Why would we need this?",
    a: "Most people who come to us already have one. The software was rarely the problem. Leads sit between stages because nothing moves them, reports disagree with what the reps know, and steps get skipped because skipping them costs nothing. We rebuild that layer so the CRM you already pay for runs the cycle.",
  },
  {
    q: "How does the Build Plan work?",
    a: "You answer a short set of questions on this page, about ten minutes, straight after the free audit. We turn that into a fixed scope: what we are building, the ship date, the price, and what is deferred. You approve it or ask for changes, pay the deposit, and the build starts.",
  },
  {
    q: "How does payment work?",
    a:
      `The payment plan is part of the deal, not an extra. Three milestones: ${usd(p.deposit)} on signature, which is 10% and secures your start date; ${usd(p.mvp)} once we deliver the MVP plan and you approve it; ${usd(p.balance)} on delivery at the end of the 30 days. ` +
      "Nothing moves forward without your sign-off. We take card through Stripe, or a wire transfer against an invoice.",
  },
  {
    q: "Can we make changes during the build?",
    a: "Small clarifications, yes. Anything that adds real work moves the date, and we will tell you that at the time rather than afterwards. That is what your Build Plan is for. New requirements go on the roadmap instead of quietly stretching the project.",
  },
  {
    q: "Can we cancel the plan, or move the system?",
    a: `Yes. After the ${PLAN_MIN_MONTHS}-month minimum you can cancel anytime in your portal, and the plan ends at the end of the month you have paid for. Ask within 30 days and we hand over the system and its data so you can run them yourself or move them to someone else. You own the system either way, once the build is paid for.`,
  },
  {
    q: "Who pays for the tools and subscriptions?",
    a: "You do, and you will know exactly what they are before you sign. Every build comes with a breakdown of every tool the system depends on, with estimated monthly and annual costs. Typically that is your CRM workspace, a domain, payment processing fees and any API subscriptions. You would pay these whoever built your system, and they are not part of our fee or your plan. Hosting on our standard setup is included while you are on a plan.",
  },
  {
    q: "Is the free audit actually free?",
    a: "Yes. Run the Lead Leakage Calculator, read the bottleneck report it writes for your business, and see what the gap is costing you. It takes about two minutes and we do not ask for your email until you want to save or share the result.",
  },
];
