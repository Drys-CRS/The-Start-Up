"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, Search, Filter, Zap, Users, Clock,
  TrendingUp, BarChart2, Check, Bell, ChevronRight,
  Layers, RefreshCw, ShieldCheck, GitMerge,
  LayoutGrid, List, Calendar, Activity,
  Code2, Monitor, Package, Sparkles, Bot, BrainCircuit, Workflow,
} from "lucide-react";
import WordMark from "./WordMark";
import { WARRANTY_DAYS } from "@/lib/pricing";

// Fade-and-rise as each section scrolls into view — plays once, doesn't re-trigger on scroll-back.
const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.5, ease: "easeOut" },
};

// ─── Industry data ─────────────────────────────────────────────────────────────

const INDUSTRIES = [
  {
    id: "saas",
    label: "SaaS / Software",
    icon: "⚡",
    tagline: "Turn free trials into revenue before the competition calls",
    stages: [
      {
        name: "New Trial",
        count: 14,
        leads: [
          { company: "Fintrack", contact: "Sarah Chen", value: "$24k /yr", days: 1, heat: "hot", note: "High feature usage on day 1" },
          { company: "Loopback AI", contact: "Tom Rivera", value: "$8.4k /yr", days: 2, heat: "hot", note: "Invited 3 teammates already" },
        ],
      },
      {
        name: "Demo Scheduled",
        count: 7,
        leads: [
          { company: "CloudNine", contact: "Emma Park", value: "$36k /yr", days: 3, heat: "warm", note: "Thursday 2pm confirmed" },
          { company: "Nexus Ops", contact: "James Lim", value: "$60k /yr", days: 5, heat: "warm", note: "Invited VP of Eng to call" },
        ],
      },
      {
        name: "Proposal Sent",
        count: 4,
        leads: [
          { company: "Mosaic Labs", contact: "Priya Sharma", value: "$96k /yr", days: 2, heat: "hot", note: "Asked about enterprise add-ons" },
          { company: "Strata HQ", contact: "Will Ford", value: "$48k /yr", days: 8, heat: "cold", note: "No reply: follow up today" },
        ],
      },
      {
        name: "Negotiation",
        count: 3,
        leads: [
          { company: "Apex Digital", contact: "Laura Moss", value: "$120k /yr", days: 4, heat: "warm", note: "Requested 10% discount" },
          { company: "Orbit SaaS", contact: "Ryan Cho", value: "$72k /yr", days: 1, heat: "hot", note: "Legal reviewing contract" },
        ],
      },
    ],
    metrics: [
      { label: "Trial-to-demo rate", value: "34%" },
      { label: "Demo-to-close rate", value: "28%" },
      { label: "Days to close", value: "22 days" },
    ],
    insights: [
      { icon: Clock, title: "Respond while interest is fresh", body: "Assign each new trial to an available rep automatically, instead of leaving it in a shared inbox." },
      { icon: TrendingUp, title: "Usage can show interest", body: "Inviting teammates, connecting integrations and using key features early can all be signs of interest. Score them automatically and alert a rep." },
      { icon: Bell, title: "Drip at the right moment, not on a schedule", body: "Trigger follow-up based on activity. A rep gets notified the moment a trial user returns after 5 days of silence, not because a calendar reminder fired." },
    ],
    automations: [
      "Trial signup → rep assigned by territory within 2 minutes",
      "Day 3 of no activity → automated re-engagement email",
      "Demo request → calendar link sent instantly",
      "Proposal opened → rep notified in real time",
      "No reply after 5 days → escalation flag to team lead",
      "Won deal → CSM handoff checklist triggered",
    ],
  },

  {
    id: "agency",
    label: "Agency / Marketing",
    icon: "🎯",
    tagline: "Stop losing retainer clients to slow proposals and poor follow-through",
    stages: [
      {
        name: "New Inquiry",
        count: 11,
        leads: [
          { company: "Summit Brands", contact: "Alex Thompson", value: "$84k /yr", days: 1, heat: "hot", note: "Inbound: came from Google Ads case study" },
          { company: "Coastal Media", contact: "Nina Reyes", value: "$36k project", days: 3, heat: "warm", note: "Referral from Bloom client" },
        ],
      },
      {
        name: "Discovery",
        count: 6,
        leads: [
          { company: "Urban Digital", contact: "David Lee", value: "$156k /yr", days: 2, heat: "hot", note: "Discovery call done: big brief" },
          { company: "Pinnacle Foods", contact: "Rachel Kim", value: "$42k project", days: 6, heat: "warm", note: "Awaiting brief document from client" },
        ],
      },
      {
        name: "Proposal Out",
        count: 5,
        leads: [
          { company: "Bloom Co.", contact: "Marcus Webb", value: "$96k /yr", days: 3, heat: "warm", note: "Proposal delivered, reviewing internally" },
          { company: "Tandem Labs", contact: "Sofia Diaz", value: "$28k project", days: 10, heat: "cold", note: "Went quiet: competitor risk" },
        ],
      },
      {
        name: "Contract",
        count: 2,
        leads: [
          { company: "Helix Creative", contact: "James Park", value: "$120k /yr", days: 1, heat: "hot", note: "SOW signing this week" },
          { company: "Radiant Group", contact: "Claire Tan", value: "$60k /yr", days: 4, heat: "warm", note: "Finalising payment terms" },
        ],
      },
    ],
    metrics: [
      { label: "Proposal win rate", value: "41%" },
      { label: "Avg. time to proposal", value: "4.2 days" },
      { label: "Retainer vs. project mix", value: "62% ret." },
    ],
    insights: [
      { icon: Users, title: "Referrals need a pipeline too", body: "Record where each referral came from, who to thank and what the work was worth." },
      { icon: Layers, title: "Capacity determines what you can close", body: "Taking on a new retainer only makes sense if you have the hours. Link your pipeline to your team's capacity, so you can check before you promise a start date." },
      { icon: TrendingUp, title: "Project clients could become retainer clients", body: "Flag finished projects automatically instead of hoping someone remembers to follow up." },
    ],
    automations: [
      "Inquiry received → routed by service type within 1 hour",
      "Discovery call booked → brief template sent automatically",
      "Proposal sent → 3-day and 7-day follow-up reminders",
      "Project delivered → retainer upsell sequence triggered",
      "Client silent >14 days → account health alert to account manager",
      "Referral partner who sent a lead → thank-you task created",
    ],
  },

  {
    id: "professional",
    label: "Professional Services",
    icon: "📋",
    tagline: "Win more mandates, manage capacity, and never miss a referral follow-up",
    stages: [
      {
        name: "Enquiry",
        count: 9,
        leads: [
          { company: "Highfield Group", contact: "Tom Bradley", value: "$45k", days: 1, heat: "hot", note: "Referred by Meridian partner" },
          { company: "Venture Advisory", contact: "Lisa Park", value: "$120k", days: 2, heat: "hot", note: "M&A mandate: time sensitive" },
        ],
      },
      {
        name: "Initial Meeting",
        count: 5,
        leads: [
          { company: "Crestview Mgmt", contact: "Chris West", value: "$28k", days: 4, heat: "warm", note: "Meeting done, awaiting their go-ahead" },
          { company: "Paragon Legal", contact: "Diana Shore", value: "$65k", days: 7, heat: "warm", note: "Conflict check passed: proposal next" },
        ],
      },
      {
        name: "Proposal Sent",
        count: 4,
        leads: [
          { company: "Silverstone Co", contact: "Paul Ngo", value: "$90k", days: 3, heat: "warm", note: "Senior partner reviewing" },
          { company: "Argent Capital", contact: "Helen Marsh", value: "$150k", days: 9, heat: "cold", note: "Stalled: champion on leave" },
        ],
      },
      {
        name: "Engagement Letter",
        count: 3,
        leads: [
          { company: "Fortis Partners", contact: "Rob Chen", value: "$52k", days: 2, heat: "hot", note: "Letter signed, deposit incoming" },
          { company: "Meridian Holdings", contact: "Anna Liu", value: "$200k", days: 1, heat: "hot", note: "Multi-phase engagement confirmed" },
        ],
      },
    ],
    metrics: [
      { label: "Enquiry-to-engagement", value: "39%" },
      { label: "Referral source visibility", value: "100%" },
      { label: "Avg. time to proposal", value: "5.8 days" },
    ],
    insights: [
      { icon: ShieldCheck, title: "Conflict checks shouldn't live in spreadsheets", body: "A central system can flag possible conflicts of interest for someone to review before a partner commits time to a pitch." },
      { icon: Users, title: "Keep track of referral relationships", body: "Record who sent each referral and when to follow up, instead of relying on memory." },
      { icon: BarChart2, title: "Billable capacity drives pipeline decisions", body: "Linking live pipeline to team availability means partners can see, before accepting a mandate, whether the firm can deliver it in the timeframe promised." },
    ],
    automations: [
      "Enquiry → conflict-check checklist assigned to managing partner",
      "Conflict clear → initial meeting link sent within 24 hours",
      "Meeting complete → proposal template pre-filled and assigned",
      "Engagement letter issued → billing setup task triggered",
      "Matter closed → client satisfaction survey + referral request",
      "Inactive client >90 days → relationship check-in reminder",
    ],
  },

  {
    id: "recruitment",
    label: "Recruitment / Staffing",
    icon: "🔍",
    tagline: "Fill roles faster and build the client relationships that keep coming back",
    stages: [
      {
        name: "Job Brief",
        count: 16,
        leads: [
          { company: "BlueSky Tech", contact: "CTO Role", value: "$45k fee", days: 2, heat: "hot", note: "Exclusive brief: 6-week SLA" },
          { company: "Falcon Media", contact: "Head of Mktg", value: "$32k fee", days: 1, heat: "hot", note: "3 competitors on this role" },
        ],
      },
      {
        name: "Sourcing",
        count: 12,
        leads: [
          { company: "Granite Corp", contact: "CFO Role", value: "$78k fee", days: 5, heat: "warm", note: "8 candidates in pipeline" },
          { company: "Novus Health", contact: "Clinical Dir.", value: "$55k fee", days: 8, heat: "warm", note: "Market tight: expanding search" },
        ],
      },
      {
        name: "Interview Stage",
        count: 8,
        leads: [
          { company: "Redwood Capital", contact: "Portfolio Mgr", value: "$62k fee", days: 3, heat: "hot", note: "Final 2 candidates: decision Fri" },
          { company: "Zephyr FMCG", contact: "Sales Director", value: "$48k fee", days: 6, heat: "warm", note: "Second interviews next week" },
        ],
      },
      {
        name: "Offer / Placed",
        count: 4,
        leads: [
          { company: "Aura Retail", contact: "COO Role", value: "$90k fee", days: 1, heat: "hot", note: "Offer accepted: start date confirmed" },
          { company: "Kinetic Auto", contact: "Ops Manager", value: "$34k fee", days: 2, heat: "hot", note: "Counter-offer risk: monitor" },
        ],
      },
    ],
    metrics: [
      { label: "Avg. time-to-fill", value: "28 days" },
      { label: "Offer acceptance rate", value: "84%" },
      { label: "Client reorder rate", value: "71%" },
    ],
    insights: [
      { icon: Clock, title: "See how long each role has been open", body: "Track open roles in one place, so consultants can see which ones need attention first." },
      { icon: GitMerge, title: "Connect candidates and roles", body: "Link available candidates to active roles, so you can start each shortlist with people you already know." },
      { icon: RefreshCw, title: "Placed candidates could become clients", body: "Automated check-ins at 6 and 12 months help you stay in touch without managing the dates by hand." },
    ],
    automations: [
      "New brief → search criteria auto-matched against candidate database",
      "Candidate submitted → client acknowledgement and status link sent",
      "Interview confirmed → prep notes sent to candidate automatically",
      "Offer made → counter-offer risk checklist triggered for consultant",
      "Placement at 1 month → check-in survey sent to both client and candidate",
      "Placed candidate anniversary → relationship re-engagement task created",
    ],
  },

  {
    id: "distribution",
    label: "Distribution / Wholesale",
    icon: "📦",
    tagline: "Convert first orders into lifetime accounts with zero manual follow-up",
    stages: [
      {
        name: "New Prospect",
        count: 22,
        leads: [
          { company: "Metro Supplies", contact: "Jake Russo", value: "$180k /yr", days: 2, heat: "hot", note: "Attended trade show: hot lead" },
          { company: "Clearfield Dist.", contact: "Monica Lee", value: "$95k /yr", days: 4, heat: "warm", note: "Currently with competitor" },
        ],
      },
      {
        name: "Quote Sent",
        count: 14,
        leads: [
          { company: "Pacific Foods", contact: "Brian Chow", value: "$420k /yr", days: 1, heat: "hot", note: "Volume quote: decision this week" },
          { company: "Harvest Retail", contact: "Donna Pierce", value: "$72k /yr", days: 9, heat: "cold", note: "Quote not opened: resend?" },
        ],
      },
      {
        name: "Trial Order",
        count: 7,
        leads: [
          { company: "Northgate Foods", contact: "Ian Walsh", value: "$240k /yr", days: 5, heat: "warm", note: "Trial order fulfilled: feedback pending" },
          { company: "Eastern Dist.", contact: "Fiona Marsh", value: "$110k /yr", days: 3, heat: "warm", note: "Second sample order placed" },
        ],
      },
      {
        name: "Active Account",
        count: 38,
        leads: [
          { company: "Summit Whole.", contact: "George Tan", value: "$560k /yr", days: 0, heat: "hot", note: "Reorder every 3 weeks: on track" },
          { company: "Blue Ridge Co.", contact: "Amy Foster", value: "$195k /yr", days: 14, heat: "cold", note: "Overdue reorder: rep to call" },
        ],
      },
    ],
    metrics: [
      { label: "Trial-to-account rate", value: "68%" },
      { label: "Avg. reorder cycle", value: "21 days" },
      { label: "Key account retention", value: "91%" },
    ],
    insights: [
      { icon: RefreshCw, title: "Spot overdue reorders", body: "Flag accounts that have passed their usual reorder date, so a rep can get in touch." },
      { icon: Users, title: "Territory management at scale", body: "As you add accounts, it gets harder to remember which rep covers each region and account tier. Automated routing sends each inquiry to the rep you've assigned." },
      { icon: TrendingUp, title: "Follow up on trial orders", body: "Prompt a rep to check in after each trial order is delivered, instead of waiting for the customer to get in touch." },
    ],
    automations: [
      "Enquiry from new region → assigned to correct territory rep instantly",
      "Quote sent → not opened in 3 days → rep prompted to call",
      "Trial order fulfilled → automatic 48-hour satisfaction follow-up",
      "Account reorder window reached → rep reminder before client lapses",
      "Order value increases 30% → flag as key account candidate",
      "Credit limit approached → finance team notified before order placed",
    ],
  },

  {
    id: "financial",
    label: "Financial Services",
    icon: "📈",
    tagline: "Onboard clients faster and keep a record of each step",
    stages: [
      {
        name: "Enquiry",
        count: 12,
        leads: [
          { company: "Hartwell Family", contact: "Robert Hartwell", value: "$2.4M AUM", days: 1, heat: "hot", note: "Referral from existing client" },
          { company: "Chen Investments", contact: "Lucy Chen", value: "$850k AUM", days: 3, heat: "warm", note: "Reviewing three advisers" },
        ],
      },
      {
        name: "KYC / Needs Analysis",
        count: 7,
        leads: [
          { company: "Parkside Pension", contact: "David Moore", value: "$5.1M AUM", days: 4, heat: "warm", note: "Documents 80% received" },
          { company: "Stafford Trust", contact: "Karen Walsh", value: "$1.8M AUM", days: 7, heat: "warm", note: "AML check pending" },
        ],
      },
      {
        name: "Solution Proposed",
        count: 5,
        leads: [
          { company: "Mercer Holdings", contact: "Philip Grant", value: "$3.2M AUM", days: 2, heat: "hot", note: "Portfolio model approved by client" },
          { company: "Avon Trustees", contact: "Sandra King", value: "$920k AUM", days: 8, heat: "cold", note: "Board meeting delayed decision" },
        ],
      },
      {
        name: "Compliance & Onboarding",
        count: 3,
        leads: [
          { company: "Blackthorn Capital", contact: "George Niven", value: "$7.5M AUM", days: 3, heat: "hot", note: "Final compliance sign-off today" },
          { company: "Unity Wealth", contact: "Tina Rhodes", value: "$1.4M AUM", days: 5, heat: "warm", note: "Account setup in progress" },
        ],
      },
    ],
    metrics: [
      { label: "Avg. days to onboard", value: "18 days" },
      { label: "KYC document completion", value: "94%" },
      { label: "Referral conversion rate", value: "67%" },
    ],
    insights: [
      { icon: ShieldCheck, title: "Make onboarding clear", body: "A simple checklist shows clients which documents you still need and lets them upload everything in one place." },
      { icon: BarChart2, title: "Keep a record of client contact", body: "Log calls, messages and agreed actions in one place. Your compliance adviser should decide which records your firm needs to keep." },
      { icon: Users, title: "Remember to ask for referrals", body: "Flag clients with a review meeting coming up, so advisers remember to ask for introductions." },
    ],
    automations: [
      "Enquiry → fact-find questionnaire sent within 1 hour",
      "Prospect responds → KYC document checklist triggered with upload link",
      "Document gap detected → automated reminder every 3 days",
      "Proposal accepted → compliance workflow and account setup triggered",
      "Client onboarded → annual review date auto-scheduled",
      "Review date approaching → re-engagement and referral request sequence",
    ],
  },

  // ── NEW SECTORS ──────────────────────────────────────────────────────────────

  {
    id: "healthcare",
    label: "Healthcare",
    icon: "❤️",
    tagline: "Reduce admin, fill appointment gaps, and keep patients from falling through the cracks",
    stages: [
      {
        name: "Referral Received",
        count: 18,
        leads: [
          { company: "Dr. Patel Clinic", contact: "Ref: James Wu", value: "$320 /visit", days: 1, heat: "hot", note: "GP referral: urgent physio assessment" },
          { company: "Metro Hospital", contact: "Ref: Sarah Young", value: "$280 /visit", days: 3, heat: "warm", note: "Post-surgery rehabilitation programme" },
        ],
      },
      {
        name: "Assessment Booked",
        count: 12,
        leads: [
          { company: "Northside Surgery", contact: "Ref: Tom Abbas", value: "$450 package", days: 2, heat: "hot", note: "Initial assessment Tuesday 10am" },
          { company: "Self-referral", contact: "Lucy Hammond", value: "$390 package", days: 5, heat: "warm", note: "Waiting for insurance pre-authorisation" },
        ],
      },
      {
        name: "Treatment Plan Active",
        count: 9,
        leads: [
          { company: "Riverdale Corp", contact: "Occupational, 4 staff", value: "$1,200 /mo", days: 8, heat: "warm", note: "Corporate health plan: monthly review" },
          { company: "Self-pay", contact: "Mark Simons", value: "$195 /session", days: 3, heat: "hot", note: "6-session plan, 4 remaining" },
        ],
      },
      {
        name: "Ongoing Care",
        count: 24,
        leads: [
          { company: "Example Employer", contact: "Corporate, 12 staff", value: "$3,600 /mo", days: 0, heat: "hot", note: "Annual contract renewing next month" },
          { company: "Long-term patient", contact: "Helen Brant", value: "$195 /session", days: 21, heat: "cold", note: "Missed last 2 appointments: re-engage" },
        ],
      },
    ],
    metrics: [
      { label: "Appointment fill rate", value: "91%" },
      { label: "Referral response time", value: "4 hrs" },
      { label: "Patient retention (12mo)", value: "78%" },
    ],
    insights: [
      { icon: Clock, title: "Remind patients about appointments", body: "Send SMS and email reminders automatically before each appointment." },
      { icon: RefreshCw, title: "Keep referrals moving", body: "See which GPs and specialists send you work, and follow up on referrals that are still open." },
      { icon: ShieldCheck, title: "Keep patient contact in one place", body: "Keep timestamped notes of patient contact together. Your compliance adviser should decide which health data rules apply to you." },
    ],
    automations: [
      "Referral received → intake form sent to patient within 1 hour",
      "Appointment booked → confirmation + preparation notes sent",
      "48 hours before appointment → SMS and email reminder",
      "No-show → rebooking link sent automatically within 30 minutes",
      "Treatment plan milestone → progress note triggered for practitioner",
      "Corporate plan renewal date approaching → account manager alerted",
    ],
  },

  {
    id: "realestate",
    label: "Real Estate",
    icon: "🏠",
    tagline: "Give every buyer, seller, and tenant the response speed that closes the deal",
    stages: [
      {
        name: "New Enquiry",
        count: 34,
        leads: [
          { company: "Buyer: Johnson Family", contact: "Michael Johnson", value: "$680k budget", days: 1, heat: "hot", note: "Pre-approved, needs 4-bed in Northdale" },
          { company: "Landlord: investment", contact: "Priya Naidoo", value: "$2,200 /mo rental", days: 2, heat: "warm", note: "2 units to let: portfolio landlord" },
        ],
      },
      {
        name: "Viewing Arranged",
        count: 18,
        leads: [
          { company: "Buyer: Chen Family", contact: "David Chen", value: "$540k budget", days: 4, heat: "warm", note: "Saturday 10am: 3 properties shortlisted" },
          { company: "Corporate tenant", contact: "Apex Tech (HR)", value: "$3,800 /mo lease", days: 2, heat: "hot", note: "Office lease decision by end of month" },
        ],
      },
      {
        name: "Offer Stage",
        count: 8,
        leads: [
          { company: "Buyer: Williams", contact: "Sarah Williams", value: "$612k offer", days: 3, heat: "hot", note: "5% under asking: counter submitted" },
          { company: "Relocating tenant", contact: "Horizon Group", value: "$4,200 /mo", days: 7, heat: "warm", note: "Awaiting head-office sign-off" },
        ],
      },
      {
        name: "Sale / Lease Agreed",
        count: 5,
        leads: [
          { company: "Buyer: completed", contact: "The Nguyen Family", value: "$725k", days: 1, heat: "hot", note: "Exchange this Friday" },
          { company: "Tenant: signed", contact: "Pulse Fitness", value: "$5,400 /mo", days: 2, heat: "hot", note: "Lease signed: keys handover booked" },
        ],
      },
    ],
    metrics: [
      { label: "Enquiry response time", value: "9 mins" },
      { label: "Viewing-to-offer rate", value: "44%" },
      { label: "Avg. days to close", value: "31 days" },
    ],
    insights: [
      { icon: Clock, title: "Respond to every enquiry", body: "Acknowledge each enquiry automatically and assign it to an agent, even outside office hours." },
      { icon: Users, title: "Buyer profiles save lost matches", body: "When a new property is listed, your system can automatically match it against every active buyer profile and alert the right people, before the property even hits the public portals." },
      { icon: TrendingUp, title: "Stay in touch after the sale", body: "Automated annual valuations and check-ins help you stay in touch with landlords, investors and homeowners." },
    ],
    automations: [
      "Enquiry received → auto-acknowledgement + agent assigned within 5 mins",
      "Viewing booked → confirmation, directions, and property details sent",
      "Offer submitted → seller notified instantly with full details",
      "Offer agreed → conveyancing checklist triggered for both parties",
      "Keys handed over → 30-day check-in and review request sent",
      "Landlord's lease anniversary → rental appraisal offer automated",
    ],
  },

  {
    id: "ecommerce",
    label: "E-commerce & Retail",
    icon: "🛒",
    tagline: "Turn first-time stockists into recurring wholesale accounts",
    stages: [
      {
        name: "New Brand Lead",
        count: 28,
        leads: [
          { company: "Sunrise Organics", contact: "Kate Walsh, Buyer", value: "$48k /yr", days: 1, heat: "hot", note: "Inbound from trade show: 3 SKUs" },
          { company: "Urban Outpost", contact: "Ben Zhao, CEO", value: "$22k /yr", days: 3, heat: "warm", note: "Looking to switch current supplier" },
        ],
      },
      {
        name: "Sample Sent",
        count: 14,
        leads: [
          { company: "Nature's Best Retail", contact: "Amanda Price", value: "$96k /yr", days: 5, heat: "warm", note: "Samples out: feedback call in 2 days" },
          { company: "Peak Performance", contact: "Ross Turner, Buyer", value: "$34k /yr", days: 9, heat: "cold", note: "No feedback: follow up this week" },
        ],
      },
      {
        name: "Trial Order",
        count: 7,
        leads: [
          { company: "FreshBox Retail", contact: "Lisa Ng", value: "$61k /yr", days: 4, heat: "warm", note: "Trial order fulfilled: reorder in 3 weeks" },
          { company: "Vitality Stores", contact: "Cam Davis", value: "$180k /yr", days: 2, heat: "hot", note: "Trial exceeded targets: contract talks started" },
        ],
      },
      {
        name: "Active Stockist",
        count: 42,
        leads: [
          { company: "Wellbeing Direct", contact: "National account", value: "$420k /yr", days: 0, heat: "hot", note: "Top account: quarterly review next week" },
          { company: "Corner Health (19 stores)", contact: "Head of Buying", value: "$78k /yr", days: 18, heat: "cold", note: "Reorder overdue: competitor risk" },
        ],
      },
    ],
    metrics: [
      { label: "Sample-to-order rate", value: "54%" },
      { label: "Avg. account LTV", value: "$112k" },
      { label: "Stockist retention rate", value: "88%" },
    ],
    insights: [
      { icon: RefreshCw, title: "See which reorders are due", body: "Flag accounts that are close to their usual reorder date, so a rep can get in touch." },
      { icon: BarChart2, title: "Notice when an account goes quiet", body: "If a stockist who usually reorders every 4 weeks hasn't ordered for 6, prompt your team to check in." },
      { icon: TrendingUp, title: "Learn from trial orders", body: "Track how well each first order sells and how soon the stockist reorders, so your team can decide which accounts to focus on." },
    ],
    automations: [
      "New lead enquiry → sample request pack sent within 2 hours",
      "Sample sent → 5-day follow-up call reminder triggered",
      "Trial order placed → thank-you + next order discount sent on delivery",
      "Reorder window passed → rep alerted before account goes quiet",
      "Account hits $50k in orders → flagged as key account for priority service",
      "No order in 60 days → win-back sequence triggered automatically",
    ],
  },

  {
    id: "construction",
    label: "Construction & Property",
    icon: "🏗️",
    tagline: "Win more tenders, track every site, and never miss a contract milestone",
    stages: [
      {
        name: "Tender Enquiry",
        count: 21,
        leads: [
          { company: "Meridian Developments", contact: "Mark Forsyth, COO", value: "$1.2M contract", days: 2, heat: "hot", note: "Mixed-use development: tender due Friday" },
          { company: "City Infrastructure", contact: "Procurement Dept", value: "$340k contract", days: 4, heat: "warm", note: "3 contractors shortlisted" },
        ],
      },
      {
        name: "Site Survey",
        count: 9,
        leads: [
          { company: "Harrington Group", contact: "Project Director", value: "$780k contract", days: 3, heat: "warm", note: "Site survey done: pricing in progress" },
          { company: "Nova Retail Parks", contact: "Development Manager", value: "$2.4M contract", days: 7, heat: "hot", note: "Preliminary design approved: quote next" },
        ],
      },
      {
        name: "Quote Submitted",
        count: 6,
        leads: [
          { company: "Peak Property Ltd", contact: "Steve Lau, MD", value: "$510k contract", days: 4, heat: "warm", note: "Quote submitted: decision in 2 weeks" },
          { company: "Riverside Consortium", contact: "Project Lead", value: "$1.8M contract", days: 10, heat: "cold", note: "Stalled: decision delayed by planning" },
        ],
      },
      {
        name: "Awarded",
        count: 4,
        leads: [
          { company: "Summit Build Ltd", contact: "Contract Manager", value: "$960k contract", days: 1, heat: "hot", note: "Contract signed: mobilisation next week" },
          { company: "Greenfield Holdings", contact: "J. Blackwood, Owner", value: "$3.1M contract", days: 3, heat: "hot", note: "Largest active contract: phase 1 underway" },
        ],
      },
    ],
    metrics: [
      { label: "Tender win rate", value: "38%" },
      { label: "Avg. quote turnaround", value: "4.1 days" },
      { label: "Variation order tracking", value: "100%" },
    ],
    insights: [
      { icon: Clock, title: "Tender deadlines wait for no one", body: "Track each open tender, its deadline and the documents it needs, with automatic reminders." },
      { icon: Layers, title: "Site and project capacity limits what you can bid", body: "Before you commit to a new project, see what your teams are already working on. That helps you avoid bidding for work you can't staff." },
      { icon: BarChart2, title: "Track every variation order", body: "Record and price each change in scope, so you can see how it affects your margin and bill for it." },
    ],
    automations: [
      "Tender received → checklist assigned to estimator with deadline",
      "Site survey complete → quote template pre-filled and assigned",
      "Quote submitted → 7-day and 14-day follow-up reminders",
      "Contract awarded → project setup checklist triggered",
      "Variation order raised → approval workflow and margin impact flagged",
      "Project milestone reached → invoice trigger and client notification",
    ],
  },

  {
    id: "education",
    label: "Education & Training",
    icon: "🎓",
    tagline: "Convert more enquiries to enrolments and keep your intake calendar full",
    stages: [
      {
        name: "Enquiry",
        count: 46,
        leads: [
          { company: "Example Advisory", contact: "L&D Manager, Thabo N.", value: "$28k cohort", days: 1, heat: "hot", note: "60 staff: leadership development programme" },
          { company: "Private enquiry", contact: "Mrs Daniels (parent)", value: "$12k /yr", days: 3, heat: "warm", note: "Year 10 entry: requested prospectus" },
        ],
      },
      {
        name: "Open Day / Consult",
        count: 22,
        leads: [
          { company: "Example Audit Firm", contact: "HR Director", value: "$54k contract", days: 2, heat: "hot", note: "Attended open session: follow-up call Thurs" },
          { company: "Private: family", contact: "The Peterson Family", value: "$12k /yr", days: 5, heat: "warm", note: "Visited campus: comparing 2 institutions" },
        ],
      },
      {
        name: "Application Submitted",
        count: 14,
        leads: [
          { company: "Example Bank", contact: "People Lead, K. Adams", value: "$72k contract", days: 3, heat: "hot", note: "Application in: assessment pending" },
          { company: "Student: bursary", contact: "Amara Osei", value: "$18k /yr", days: 6, heat: "warm", note: "Academic assessment complete" },
        ],
      },
      {
        name: "Enrolled",
        count: 9,
        leads: [
          { company: "Example Telecom", contact: "L&D, 24 staff enrolled", value: "$96k /yr", days: 0, heat: "hot", note: "Enterprise deal: cohort 2 already requested" },
          { company: "Full-fee student", contact: "Jordan Baptiste", value: "$12k /yr", days: 2, heat: "warm", note: "Enrolled: orientation in 3 weeks" },
        ],
      },
    ],
    metrics: [
      { label: "Enquiry-to-enrolment", value: "19%" },
      { label: "Corporate deal avg. value", value: "$48k" },
      { label: "Open day show-up rate", value: "74%" },
    ],
    insights: [
      { icon: Clock, title: "Reply to every enquiry", body: "Acknowledge each enquiry automatically and assign it to a counsellor." },
      { icon: TrendingUp, title: "Give corporate training its own pipeline", body: "Track corporate deals separately from student enquiries, so each gets the right follow-up." },
      { icon: BarChart2, title: "Plan ahead for intake", body: "Use past enquiries to help estimate demand and plan admissions staffing." },
    ],
    automations: [
      "Enquiry received → personalised info pack sent within 15 minutes",
      "Open day RSVP → confirmation + calendar invite + reminder sequence",
      "Application submitted → acknowledgement + next steps sent instantly",
      "Application approved → offer letter triggered with acceptance deadline",
      "Offer accepted → onboarding checklist and orientation invite sent",
      "Corporate inquiry → account manager assigned and scoping call booked",
    ],
  },

  // ── CUSTOM APP SECTOR ────────────────────────────────────────────────────────
  {
    id: "custom",
    label: "Custom App",
    icon: "⚙️",
    tagline: "Beyond CRM: purpose-built tools for any workflow you can describe",
    isCustomApp: true,
    insights: [
      { icon: Code2, title: "Built around how you work", body: "Off-the-shelf software is made for many kinds of business. A custom app is built around your workflow, so you don't have to change how you work to fit the software." },
      { icon: Zap, title: "A 30-day build", body: "The 30 days start once the agreement is signed and the deposit is paid. You review and approve the MVP plan along the way." },
      { icon: ShieldCheck, title: "You own what we build", body: "Once the build is paid for, the system, the data and the documentation are yours. Our own reusable internal tools stay ours." },
    ],
    automations: [
      "Agreement signed and deposit paid → the 30 days start",
      "MVP plan ready → you review and approve it",
      "Build delivered → recorded training and full documentation",
      `Build delivered → ${WARRANTY_DAYS}-day warranty on faults starts`,
      "Build delivered → your monthly plan starts",
      "Support request on a plan → first reply within your plan's reply time",
    ],
  },
];

// ─── Custom app types ──────────────────────────────────────────────────────────

const CUSTOM_APPS = [
  {
    icon: Monitor,
    name: "Client Portal",
    desc: "Give clients real-time visibility into project status, approvals, invoices, and communication, all branded to your business.",
    examples: [
      "Live project progress & milestone board",
      "Document review and approval workflows",
      "Invoice and payment tracking",
      "Secure messaging channel",
    ],
  },
  {
    icon: Calendar,
    name: "Booking & Scheduling System",
    desc: "Replace back-and-forth emails with automated booking flows, smart reminders, and real-time capacity management.",
    examples: [
      "Online booking interface",
      "Staff availability and capacity management",
      "Automated confirmations and reminders",
      "Cancellation and rescheduling flows",
    ],
  },
  {
    icon: Users,
    name: "Employee Onboarding Hub",
    desc: "Standardise how new hires get up to speed: tasks, documents, introductions, and sign-offs all tracked in one place.",
    examples: [
      "Day-1 to Week-4 task checklists",
      "Document signing and compliance tracking",
      "Manager approval workflows",
      "Training completion and certification records",
    ],
  },
  {
    icon: BarChart2,
    name: "Executive Reporting Dashboard",
    desc: "Give leadership the numbers they actually need. Live, not updated every Friday in a spreadsheet one version behind.",
    examples: [
      "Live KPI and revenue board",
      "Team performance and output metrics",
      "Pipeline and forecast views",
      "Custom charts with filter controls",
    ],
  },
  {
    icon: Package,
    name: "Inventory & Stock Management",
    desc: "Track stock levels, flag low inventory before it becomes a problem, and trigger reorder workflows automatically.",
    examples: [
      "Real-time stock level board",
      "Low-stock alert automations",
      "Supplier reorder request workflows",
      "Purchase order tracking and history",
    ],
  },
  {
    icon: Code2,
    name: "Fully Custom Internal Tool",
    desc: "If none of the above fits, we scope a tool to your exact workflow, built in 30 days, documented, and fully yours.",
    examples: [
      "Any workflow digitised and automated",
      "Connects to your existing stack via API",
      "Reporting built around your specific KPIs",
      "Full documentation, yours to own and extend",
    ],
  },
];

// ─── Service overview cards ────────────────────────────────────────────────────

const SERVICE_CARDS = [
  {
    icon: GitMerge,
    accent: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400",
    title: "CRM & Lead Pipeline",
    desc: "One structured system that captures every lead from every source, routes them to the right person, and tracks every deal from first touch to close.",
    points: [
      "Single pipeline across all inbound channels",
      "Auto-routing by territory or service type",
      "Follow-up automation so nothing goes cold",
      "Win/loss reporting by source and rep",
    ],
  },
  {
    icon: Zap,
    accent: "bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400",
    title: "Workflow Automation",
    desc: "Replace the manual tasks your team repeats every day with automated flows that trigger on the right event at the right time, without anyone managing them.",
    points: [
      "Trigger-based sequences and task creation",
      "Cross-system integrations via API",
      "Escalation rules for time-sensitive items",
      "Instant notifications to the right person",
    ],
  },
  {
    icon: Code2,
    accent: "bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400",
    title: "Custom App Development",
    desc: "When off-the-shelf tools don't fit your workflow, we build purpose-built apps in 30 days: portals, booking systems, dashboards, and more.",
    points: [
      "Scoped precisely to your requirements",
      "Built and live in 30 days",
      "Full documentation, you own it entirely",
      "Connects to your existing tools via API",
    ],
  },
];

// ─── Generic benefits ──────────────────────────────────────────────────────────

const BENEFITS = [
  {
    icon: Zap,
    title: "Capture every lead",
    body: "Web forms, email, phone, referrals, trade shows. Every channel feeds one place. Nothing falls into an inbox and dies.",
    points: ["Unified inbox for all inbound sources", "Duplicate detection and smart merging", "Auto-assign based on territory, service, or tier"],
  },
  {
    icon: GitMerge,
    title: "Automate the follow-up",
    body: "Sequences, reminders, and escalations run without anyone remembering to set them.",
    points: ["Time-based and behaviour-triggered sequences", "Escalation rules when leads go cold", "Team notifications so nothing needs manual chasing"],
  },
  {
    icon: BarChart2,
    title: "Report what leadership actually needs",
    body: "Pipeline value by stage, win rates by source, average deal duration, team performance. Live, not in a spreadsheet updated every Friday.",
    points: ["Live pipeline and revenue forecasting", "Win/loss analysis by source and rep", "Conversion rates at every stage"],
  },
];

// ─── Lookups ───────────────────────────────────────────────────────────────────

const HEAT = {
  hot:  { dot: "bg-teal-500", bar: "border-l-teal-500", label: "Hot",  hex: "#14b8a6" },
  warm: { dot: "bg-teal-300",    bar: "border-l-teal-300",    label: "Warm", hex: "#5eead4" },
  cold: { dot: "bg-slate-300",   bar: "border-l-slate-300",   label: "Cold", hex: "#cbd5e1" },
};

// ─── AI data per industry ───────────────────────────────────────────────────────

const AI_DATA = {
  saas: {
    agents: [
      { icon: "⚡", name: "Trial Scoring Agent", desc: "Monitors feature usage, seat invitations, and company signals, then routes high-intent trials to sales within 2 minutes." },
      { icon: "✍️", name: "Follow-up Writer", desc: "Generates personalised outreach based on trial activity and company profile." },
      { icon: "🔔", name: "Churn Early Warning", desc: "Detects usage drops before cancellation intent becomes visible. Triggers re-engagement sequences while accounts are still recoverable." },
    ],
    workflows: [
      "Trial signup → AI scores intent → hot leads routed to SDR in < 5 min",
      "Demo no-show → AI drafts reschedule email → sent within 15 min automatically",
      "Proposal viewed → activity signal detected → personalised follow-up triggered",
      "30-day no activity → churn risk flagged → retention offer sent",
    ],
    win: "The agent handles the triage, and your team handles the conversations.",
  },
  agency: {
    agents: [
      { icon: "🎯", name: "Brief Qualifier", desc: "Analyses new enquiries for budget, timeline, and brief quality, then scores fit and auto-assigns to the right account manager." },
      { icon: "📝", name: "Proposal Writer Agent", desc: "Generates proposal first drafts from brief inputs, past wins, and pricing rules. Account managers review and personalise, not write from scratch." },
      { icon: "📊", name: "Retainer Health Monitor", desc: "Tracks retainer utilisation, delivery pace, and client communication, and flags at-risk accounts before they churn." },
    ],
    workflows: [
      "New enquiry received → AI scores fit + budget → assigned within 10 min",
      "Proposal not opened after 3 days → AI nudge email drafted + sent",
      "Retainer 80% utilised → project manager alerted + scope conversation initiated",
      "Project completed → AI generates case study draft from delivery notes",
    ],
    win: "New enquiries are scored and assigned as they come in, so account managers can start with the best fit.",
  },
  professional: {
    agents: [
      { icon: "🔎", name: "Enquiry Triage Agent", desc: "Qualifies inbound enquiries by matter type, urgency, and referral source, then routes to the right partner or team within minutes." },
      { icon: "🤝", name: "Referral Intelligence Agent", desc: "Tracks every referral source, conversion outcome, and relationship health. Surfaces who to thank, who to nurture, and when." },
      { icon: "📋", name: "Proposal Personaliser", desc: "Pulls relevant case precedents and prior matter data to draft tailored engagement letters for a partner to review." },
    ],
    workflows: [
      "New referral logged → AI categorises matter + routes to right team → acknowledged within 1 hour",
      "Proposal opened → read signal detected → partner alerted for follow-up",
      "Matter stalled 14 days → AI flags → internal review triggered",
      "Matter closed → AI prompts referral thank-you + review request",
    ],
    win: "Your team can see who referred each client, who to thank and when to follow up.",
  },
  recruitment: {
    agents: [
      { icon: "📄", name: "CV Screening Agent", desc: "Matches candidate profiles against role criteria, score-ranks shortlists, and flags red/green signals before a recruiter reads a word." },
      { icon: "💬", name: "Candidate Prep Agent", desc: "Sends personalised interview prep emails based on job spec, company background, and stage." },
      { icon: "🎯", name: "Brief Matcher", desc: "When a new client brief arrives, instantly matches it against your active and passive candidate pool. First shortlist in minutes, not hours." },
    ],
    workflows: [
      "New role brief → AI matches against candidate pool → ranked shortlist in minutes",
      "Interview confirmed → candidate prep email generated + sent automatically",
      "Offer stage → AI drafts offer summary + FAQ for candidate objections",
      "Placement made → AI schedules 30/60/90-day check-ins automatically",
    ],
    win: "Each CV is compared with the role first, and a recruiter decides who to shortlist.",
  },
  distribution: {
    agents: [
      { icon: "📦", name: "Reorder Predictor", desc: "Analyses purchase cycles, seasonal patterns, and account behaviour to predict when each stockist will need to reorder, before they contact you." },
      { icon: "📈", name: "Account Health Monitor", desc: "Tracks order frequency, value trends, and communication gaps. Flags accounts going quiet before they're lost." },
      { icon: "🛒", name: "New SKU Recommender", desc: "When you launch a new product line, AI identifies which accounts are most likely to adopt it based on past purchase patterns." },
    ],
    workflows: [
      "Reorder cycle approaching → AI nudge sent → order confirmed before stockist runs out",
      "Account quiet 21 days → health flag raised → rep prompted to call",
      "New product launched → AI generates targeted pitch list + personalised emails",
      "Large order placed → AI schedules post-delivery check-in automatically",
    ],
    win: "The system looks at past orders and reminds your team when a customer may be ready to reorder.",
  },
  financial: {
    agents: [
      { icon: "📋", name: "KYC Chaser Agent", desc: "Monitors document submission status and sends smart, personalised chasers at the right intervals." },
      { icon: "🔒", name: "Risk Scoring Agent", desc: "Analyses client portfolio, communication history, and behaviour signals to flag at-risk relationships before they escalate." },
      { icon: "📅", name: "Review Prep Agent", desc: "Generates client meeting briefs with portfolio summary, regulatory flags, and personalised talking points, so advisors walk in prepared." },
    ],
    workflows: [
      "New client onboarded → AI launches KYC document collection sequence",
      "Annual review due → AI generates client brief + sends meeting request automatically",
      "Referral received → AI scores priority + routes to right advisor within minutes",
      "Client portfolio drop → AI flags for proactive outreach before complaint",
    ],
    win: "The agent follows up on missing documents, so your team doesn't have to send each reminder by hand.",
  },
  healthcare: {
    agents: [
      { icon: "📅", name: "Appointment Rebooker", desc: "When a cancellation occurs, AI instantly contacts patients on the waitlist and fills the slot, with no admin time required." },
      { icon: "🔁", name: "Referral Tracker Agent", desc: "Acknowledges incoming referrals within minutes, routes to the right clinician, and tracks response time against targets." },
      { icon: "💙", name: "Patient Engagement Agent", desc: "Sends recall reminders, post-appointment check-ins, and satisfaction prompts at the right intervals without manual scheduling." },
    ],
    workflows: [
      "Appointment cancelled → AI contacts waitlist → slot filled within 30 min",
      "Referral received → acknowledged + routed → response time tracked vs. targets",
      "Post-appointment → AI check-in at 48 hours → satisfaction captured automatically",
      "Patient due for recall → AI reminder sequence → rebooking confirmed",
    ],
    win: "When a patient cancels, the agent offers the slot to people on the waitlist.",
  },
  realestate: {
    agents: [
      { icon: "🏠", name: "Enquiry Qualifier", desc: "Scores incoming property enquiries by intent, budget signals, and urgency, so your agents call serious buyers first, not everyone." },
      { icon: "📸", name: "Viewing Prep Agent", desc: "Before each viewing, generates a buyer profile brief for the agent: relevant questions, comparable properties, and buyer history." },
      { icon: "📬", name: "Follow-up Sequence Agent", desc: "After every viewing, automatically sends tailored follow-up at optimal intervals, so buyers stay warm without agents manually chasing." },
    ],
    workflows: [
      "Enquiry submitted → AI scores intent → priority call list for agents by 9am",
      "Viewing confirmed → buyer profile brief generated + sent to agent night before",
      "Post-viewing → AI follow-up at 4 hours, 24 hours, and 72 hours automatically",
      "Offer made → pipeline updated + vendor notification triggered instantly",
    ],
    win: "Enquiries are ranked before your agents start calling, so they know who to contact first.",
  },
  ecommerce: {
    agents: [
      { icon: "📦", name: "Sample Converter Agent", desc: "Tracks every sample sent and starts a 48-hour follow-up sequence." },
      { icon: "💰", name: "LTV Predictor", desc: "Analyses order history, frequency, and margin per account to predict future value, so your team focuses energy where it returns most." },
      { icon: "🔄", name: "Stockist Reactivator", desc: "Identifies accounts that have gone quiet and launches a targeted win-back campaign using their previous purchase patterns." },
    ],
    workflows: [
      "Sample dispatched → 48-hour AI follow-up → order nudge at 72 hours",
      "Account quiet 30 days → LTV calculated → reactivation sequence launched",
      "New product range → AI generates targeted stockist pitch based on past orders",
      "Bulk order placed → post-delivery check-in + upsell triggered at 14 days",
    ],
    win: "Every sample gets a follow-up, without anyone having to remember to send it.",
  },
  construction: {
    agents: [
      { icon: "📐", name: "Tender Qualifier", desc: "Analyses tender documents for fit, margin potential, and win probability, and ranks opportunities so your estimators bid the right jobs." },
      { icon: "⚡", name: "Quote Accelerator", desc: "Pulls past project data, supplier rates, and scope templates to generate quote first drafts, so estimators refine instead of rebuilding from zero." },
      { icon: "📋", name: "Project Milestone Agent", desc: "Monitors project stages and triggers client notifications, invoice requests, and variation tracking automatically." },
    ],
    workflows: [
      "Tender received → AI scores fit + win probability → estimator assigned in minutes",
      "Quote ready → client notified automatically → response tracked",
      "Variation submitted → approval tracked → invoice triggered on sign-off",
      "Project milestone hit → client update generated + sent automatically",
    ],
    win: "Tenders are ranked for fit, and your estimators decide which to bid on.",
  },
  education: {
    agents: [
      { icon: "🎓", name: "Enquiry Nurture Agent", desc: "Responds to prospectus requests and enquiries with personalised follow-up sequences, so no enquiry goes cold waiting for a callback." },
      { icon: "📝", name: "Enrolment Converter", desc: "Identifies incomplete applications and launches personalised completion nudges at the right intervals." },
      { icon: "🏢", name: "Corporate Training Manager", desc: "Tracks corporate training renewal cycles, usage rates, and contract expiry, for proactive outreach before renewals lapse." },
    ],
    workflows: [
      "Enquiry submitted → AI personalised response in < 5 min → nurture sequence launched",
      "Application incomplete → AI chases at 3 days, 7 days, 14 days automatically",
      "Open day confirmed → reminder sequence + pre-event info sent at right intervals",
      "Corporate contract expiring in 60 days → renewal conversation triggered",
    ],
    win: "Every enquiry gets a reply and planned follow-ups until the person decides.",
  },
  custom: {
    agents: [
      { icon: "⚙️", name: "Workflow Automation Agent", desc: "Handles repetitive routing, status updates, and notifications, so your team focuses on decisions, not data entry." },
      { icon: "🔄", name: "Data Sync Agent", desc: "Keeps data consistent across all connected platforms automatically, with no manual reconciliation and no duplicate records." },
      { icon: "📊", name: "Adoption Monitor", desc: "Tracks feature usage across your team and shows which workflows aren't being used." },
    ],
    workflows: [
      "Form submitted → AI classifies + routes to right team → SLA clock starts",
      "Integration failure → alert raised + auto-retry → escalation if unresolved",
      "Team member not using a feature → targeted nudge + micro-training sent",
      "Milestone reached → stakeholder update generated + sent automatically",
    ],
    win: "The agent handles routine routing and updates, and your team makes the decisions.",
  },
};

// ─── AI view ────────────────────────────────────────────────────────────────────

function AIView({ industry }) {
  const ai = AI_DATA[industry.id] || AI_DATA.saas;
  return (
    <div className="space-y-6">
      {/* Header callout */}
      <div className="rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 p-5 flex items-start gap-4">
        <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-teal-500">
          <BrainCircuit className="h-5 w-5 text-white" strokeWidth={2} />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-400 mb-1">AI Layer</div>
          <p className="text-sm leading-relaxed text-teal-900 dark:text-teal-300">
            An example of where AI agents and automated workflows could help in <strong>{industry.label}</strong>. Connecting AI to the systems you already use is part of our Advanced option.
          </p>
        </div>
      </div>

      {/* AI Agents */}
      <div>
        <div className="text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3">AI Agents for {industry.label}</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ai.agents.map((agent) => (
            <div key={agent.name} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
              <div className="text-2xl mb-2">{agent.icon}</div>
              <div className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white mb-1">{agent.name}</div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{agent.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Intelligent Workflows */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Workflow className="h-4 w-4 text-teal-500" strokeWidth={2.5} />
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">Intelligent Workflows</span>
        </div>
        <div className="space-y-2.5">
          {ai.workflows.map((wf, i) => (
            <div key={i} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-teal-500 text-white text-xs font-bold mt-0.5">
                {i + 1}
              </div>
              <span className="leading-relaxed">{wf}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Quick win insight */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-4 w-4 text-teal-400" strokeWidth={2.5} />
          <span className="text-xs font-semibold uppercase tracking-widest text-teal-400">How it could help</span>
        </div>
        <p className="text-sm leading-relaxed text-slate-300">{ai.win}</p>
        <motion.a whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} href="/calculator" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400">
          Get your free AI audit <ArrowRight className="h-3.5 w-3.5" />
        </motion.a>
      </div>
    </div>
  );
}

const VIEWS = [
  { id: "pipeline",  label: "Pipeline",  icon: LayoutGrid },
  { id: "timeline",  label: "Timeline",  icon: Calendar },
  { id: "dashboard", label: "Dashboard", icon: Activity },
  { id: "table",     label: "Table",     icon: List },
  { id: "ai",        label: "AI",        icon: Sparkles },
];

// ─── Lead card ─────────────────────────────────────────────────────────────────

function LeadCard({ lead }) {
  const h = HEAT[lead.heat];
  return (
    <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 border-l-4 ${h.bar} p-3 shadow-sm`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{lead.company}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{lead.contact}</div>
        </div>
        <span className={`h-2 w-2 rounded-full flex-none mt-1 ${h.dot}`} />
      </div>
      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-teal-600">{lead.value}</span>
        <span className="text-xs text-slate-400 dark:text-slate-500">{lead.days === 0 ? "Today" : `${lead.days}d in stage`}</span>
      </div>
      {lead.note && (
        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500 leading-relaxed">{lead.note}</p>
      )}
    </div>
  );
}

// ─── Kanban (pipeline) view ────────────────────────────────────────────────────

function KanbanBoard({ industry }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 py-3">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-400 dark:text-slate-500 flex-1 sm:w-48 sm:flex-none">
          <Search className="h-3.5 w-3.5 flex-none" />
          <span>Search pipeline…</span>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700">
            <Filter className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Filter</span>
          </button>
          <button className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700">
            <Bell className="h-3.5 w-3.5" />
          </button>
          <div className="hidden sm:flex -space-x-1.5">
            {["SL","AR","JK"].map((i) => (
              <div key={i} className="h-6 w-6 rounded-full bg-slate-700 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] font-bold text-white">{i}</div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 bg-slate-100 dark:bg-slate-800">
        {industry.stages.map((stage, si) => (
          <div key={stage.name} className={`p-3 ${si < industry.stages.length - 1 ? "border-r border-slate-200 dark:border-slate-700" : ""}`}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate">{stage.name}</span>
              <span className="text-xs font-mono font-semibold text-slate-400 dark:text-slate-500">{stage.count}</span>
            </div>
            <div className="space-y-2">
              {stage.leads.map((lead) => (
                <LeadCard key={lead.company} lead={lead} />
              ))}
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 h-14 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                + {stage.count - 2} more
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-6 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 overflow-x-auto">
        {industry.metrics.map((m) => (
          <div key={m.label} className="flex items-center gap-2 flex-none text-xs">
            <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
            <span className="font-semibold text-slate-900 dark:text-white">{m.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Timeline view ─────────────────────────────────────────────────────────────

function TimelineView({ industry }) {
  const MAX_DAYS = 21;
  const weeks = ["3 wks ago", "2 wks ago", "Last week", "This week"];
  const allLeads = industry.stages.flatMap((s) =>
    s.leads.map((l) => ({ ...l, stageName: s.name }))
  ).sort((a, b) => b.days - a.days);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 py-3">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Deal Timeline: days in current stage</span>
        <div className="flex items-center gap-3">
          {Object.entries(HEAT).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className={`h-2 w-2 rounded-full ${v.dot}`} /> {v.label}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
        {weeks.map((w) => (
          <div key={w} className="px-3 py-2 text-xs font-medium text-slate-400 dark:text-slate-500 text-center border-r last:border-r-0 border-slate-200 dark:border-slate-700">{w}</div>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {allLeads.map((lead) => {
          const pct = Math.min(100, Math.max(6, (lead.days / MAX_DAYS) * 100));
          return (
            <div key={lead.company + lead.contact} className="flex items-center gap-3 px-4 py-3">
              <div className="w-36 flex-none">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{lead.company}</div>
                <div className="text-xs text-slate-400 dark:text-slate-500 truncate">{lead.stageName}</div>
              </div>
              <div className="flex-1 relative h-7 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden">
                <div
                  className="absolute right-0 top-0 bottom-0 rounded-lg"
                  style={{ width: `${pct}%`, backgroundColor: HEAT[lead.heat].hex, opacity: 0.75 }}
                />
                <div className="absolute inset-0 flex items-center pl-3">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {lead.days === 0 ? "Today" : `${lead.days}d`}
                  </span>
                </div>
              </div>
              <div className="w-24 flex-none text-right">
                <div className="text-sm font-semibold text-teal-600">{lead.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-6 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 overflow-x-auto">
        {industry.metrics.map((m) => (
          <div key={m.label} className="flex items-center gap-2 flex-none text-xs">
            <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
            <span className="font-semibold text-slate-900 dark:text-white">{m.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Dashboard view ────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, accent }) {
  return (
    <div className={`rounded-2xl border p-4 ${accent ? "border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"}`}>
      <div className={`text-2xl font-bold tracking-tight ${accent ? "text-teal-700 dark:text-teal-300" : "text-slate-900 dark:text-white"}`}>{value}</div>
      <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">{label}</div>
      <div className={`text-xs mt-1 ${accent ? "text-teal-600" : "text-slate-400 dark:text-slate-500"}`}>{sub}</div>
    </div>
  );
}

function DashboardView({ industry }) {
  const allLeads = industry.stages.flatMap((s) =>
    s.leads.map((l) => ({ ...l, stageName: s.name }))
  );
  const totalCount = industry.stages.reduce((s, st) => s + st.count, 0);
  const hotLeads = allLeads.filter((l) => l.heat === "hot");
  const maxCount = Math.max(...industry.stages.map((s) => s.count));
  const funnelColors = ["#0f172a", "#334155", "#64748b", "#94a3b8"];

  return (
    <div className="space-y-4">
      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiCard label="Total in Pipeline" value={totalCount} sub="active leads" />
        <KpiCard label="Hot Leads" value={hotLeads.length} sub={`${Math.round((hotLeads.length / allLeads.length) * 100)}% of pipeline`} accent />
        <KpiCard label={industry.metrics[0].label} value={industry.metrics[0].value} sub="sample figure" />
        <KpiCard label={industry.metrics[1].label} value={industry.metrics[1].value} sub="sample figure" />
      </div>

      {/* Funnel + top prospects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">Pipeline Funnel</div>
          <div className="space-y-3">
            {industry.stages.map((stage, i) => {
              const pct = Math.max(12, Math.round((stage.count / maxCount) * 100));
              return (
                <div key={stage.name} className="flex items-center gap-3">
                  <div className="w-32 flex-none text-xs text-slate-600 dark:text-slate-400 text-right truncate">{stage.name}</div>
                  <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-7 overflow-hidden">
                    <div
                      className="h-7 rounded-full flex items-center px-3"
                      style={{ width: `${pct}%`, backgroundColor: funnelColors[i] }}
                    >
                      <span className="text-xs font-bold text-white">{stage.count}</span>
                    </div>
                  </div>
                  <div className="w-8 flex-none text-xs text-slate-400 dark:text-slate-500 text-right">
                    {Math.round((stage.count / totalCount) * 100)}%
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">Hottest Prospects</div>
          <div className="space-y-3">
            {hotLeads.slice(0, 4).map((lead) => (
              <div key={lead.company + lead.contact} className="flex items-center gap-3">
                <div className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/40 text-xs font-bold text-teal-600">
                  {lead.company.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{lead.company}</div>
                  <div className="text-xs text-slate-400 dark:text-slate-500 truncate">{lead.stageName}</div>
                </div>
                <div className="text-sm font-semibold text-teal-600 flex-none">{lead.value}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Latest Automation Activity</div>
            <div className="space-y-2">
              {industry.automations.slice(0, 3).map((a, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-400 mt-1.5 flex-none" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{a}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-3 overflow-x-auto">
        {industry.metrics.map((m) => (
          <div key={m.label} className="flex items-center gap-2 flex-none text-xs">
            <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
            <span className="font-semibold text-slate-900 dark:text-white">{m.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Table view ────────────────────────────────────────────────────────────────

function TableView({ industry }) {
  const allLeads = industry.stages.flatMap((s) =>
    s.leads.map((l) => ({ ...l, stageName: s.name }))
  );

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
      <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 py-3">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-400 dark:text-slate-500 w-48">
          <Search className="h-3.5 w-3.5 flex-none" />
          <span>Search table…</span>
        </div>
        <button className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700">
          <Filter className="h-3.5 w-3.5" /> Filter
        </button>
      </div>

      <div className="overflow-x-auto bg-white dark:bg-slate-900">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Company</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden sm:table-cell">Contact</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Stage</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Value</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Days</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Heat</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden lg:table-cell">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {allLeads.map((lead) => {
              const h = HEAT[lead.heat];
              return (
                <tr key={lead.company + lead.contact} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white max-w-[140px] truncate">{lead.company}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400 hidden sm:table-cell">{lead.contact}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">{lead.stageName}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-teal-600 whitespace-nowrap">{lead.value}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">{lead.days === 0 ? "Today" : `${lead.days}d`}</td>
                  <td className="px-4 py-3">
                    <span className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                      lead.heat === "hot" ? "text-teal-600" : lead.heat === "warm" ? "text-teal-700 dark:text-teal-400" : "text-slate-400 dark:text-slate-500"
                    }`}>
                      <span className={`h-2 w-2 rounded-full flex-none ${h.dot}`} />
                      {h.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400 dark:text-slate-500 hidden lg:table-cell max-w-xs truncate">{lead.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-6 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 overflow-x-auto">
        {industry.metrics.map((m) => (
          <div key={m.label} className="flex items-center gap-2 flex-none text-xs">
            <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
            <span className="font-semibold text-slate-900 dark:text-white">{m.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Custom app grid ───────────────────────────────────────────────────────────

function CustomAppGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {CUSTOM_APPS.map((app) => (
        <div
          key={app.name}
          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 hover:border-slate-400 dark:hover:border-slate-500 hover:shadow-sm transition-all"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 mb-4">
            <app.icon className="h-5 w-5 text-teal-400" strokeWidth={2} />
          </div>
          <div className="font-semibold tracking-tight text-slate-900 dark:text-white mb-2">{app.name}</div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-4">{app.desc}</p>
          <ul className="space-y-1.5">
            {app.examples.map((ex) => (
              <li key={ex} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                <Check className="h-3.5 w-3.5 flex-none text-teal-500 mt-px" strokeWidth={3} />
                {ex}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function CRMSimulator() {
  const [active, setActive] = useState(0);
  const [view, setView] = useState("pipeline");
  const industry = INDUSTRIES[active];

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">

        {/* Nav */}
        <div className="flex items-center justify-between mb-10 sm:mb-14">
          <a href="/"><WordMark /></a>
          <div className="flex items-center gap-3">
            <a href="/calculator" className="hidden sm:inline-flex text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
              Free audit
            </a>
            <motion.a whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} href="/calculator?step=buildplan" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 sm:px-4 text-xs font-semibold text-white hover:bg-slate-800">
              <span className="hidden sm:inline">Start your build</span>
              <span className="sm:hidden">Get started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </motion.a>
          </div>
        </div>

        {/* Hero */}
        <motion.div
          className="max-w-2xl mb-12"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" /> Interactive example: pick your industry
          </div>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-tight">
            See your pipeline.<br className="hidden sm:block" />
            <span className="text-slate-400 dark:text-slate-500">Before you build it.</span>
          </h1>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400 max-w-xl">
            Select your industry to see how a custom system would organise your leads, automate your follow-up, and surface the numbers that matter, built specifically for your business in 30 days.
          </p>
        </motion.div>

        {/* Service overview */}
        <motion.div {...reveal} className="mb-14">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">What we build</div>
          <h2 className="text-2xl font-semibold tracking-tight mb-2">Three types of systems. One team. 30 days to live.</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-7 max-w-2xl">
            Every system is custom-scoped to your business, built in 30 days, and handed over with full documentation.
            You own the system once it&apos;s paid for, and a monthly plan keeps it secure and running.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {SERVICE_CARDS.map((card, i) => (
              <motion.div
                key={card.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: i * 0.08, ease: "easeOut" }}
              >
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent} mb-4`}>
                  <card.icon className="h-4.5 w-4.5" strokeWidth={2.5} />
                </div>
                <div className="font-semibold tracking-tight mb-2">{card.title}</div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-4">{card.desc}</p>
                <ul className="space-y-1.5">
                  {card.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <Check className="h-3.5 w-3.5 flex-none text-teal-500 mt-px" strokeWidth={3} />
                      {p}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Industry picker */}
        <motion.div {...reveal}>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Explore by sector</div>
          <div className="flex flex-wrap gap-2 mb-6">
            {INDUSTRIES.map((ind, i) => (
              <motion.button
                key={ind.id}
                onClick={() => setActive(i)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium transition-all ${
                  active === i
                    ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{ind.icon}</span>
                <span>{ind.label}</span>
              </motion.button>
            ))}
          </div>
        </motion.div>

        {/* Tagline */}
        <div className="flex items-start gap-2.5 mb-3">
          <span className="text-2xl flex-none mt-0.5">{industry.icon}</span>
          <p className="text-lg font-semibold tracking-tight text-slate-800 dark:text-slate-200">{industry.tagline}</p>
        </div>

        {/* View toggle — hidden for Custom App sector */}
        {!industry.isCustomApp && (
          <div className="flex items-center gap-2 mb-5">
            <span className="text-xs text-slate-400 dark:text-slate-500 flex-none hidden sm:block">View as:</span>
            <div className="overflow-x-auto pb-0.5 flex-1">
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 w-max">
                {VIEWS.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setView(v.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                      view === v.id
                        ? "bg-slate-900 text-white"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <v.icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{v.label}</span>
                    <span className="sm:hidden">{v.label.split(" ")[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Every example screen shows invented data. Say so, or it reads as results. */}
        {(view === "ai" || !industry.isCustomApp) && (
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
            {view === "ai"
              ? "Example only. These aren't client results, and response times depend on the system."
              : "Sample data only. These aren't real clients or results."}
          </p>
        )}

        {/* Simulation area */}
        <AnimatePresence mode="wait">
          <motion.div
            key={view === "ai" ? "ai" : industry.isCustomApp ? "custom" : view}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            {view === "ai" ? (
              <AIView industry={industry} />
            ) : industry.isCustomApp ? (
              <CustomAppGrid />
            ) : view === "pipeline" ? (
              <KanbanBoard industry={industry} />
            ) : view === "timeline" ? (
              <TimelineView industry={industry} />
            ) : view === "dashboard" ? (
              <DashboardView industry={industry} />
            ) : (
              <TableView industry={industry} />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Insights + Automations */}
        <motion.div {...reveal} className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              {industry.isCustomApp ? "Why choose a custom app" : `How it could help: ${industry.label}`}
            </div>
            {industry.insights.map((ins, i) => (
              <motion.div
                key={ins.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: i * 0.08, ease: "easeOut" }}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/40">
                    <ins.icon className="h-4 w-4 text-teal-600" strokeWidth={2.5} />
                  </div>
                  <div>
                    <div className="font-semibold tracking-tight text-slate-900 dark:text-white">{ins.title}</div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{ins.body}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 h-fit">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="h-4 w-4 text-teal-500" strokeWidth={2.5} />
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {industry.isCustomApp ? "Delivery workflow" : "Built-in automations"}
              </span>
            </div>
            <ul className="space-y-3">
              {industry.automations.map((a, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <ChevronRight className="h-4 w-4 flex-none text-teal-500 mt-0.5" strokeWidth={2.5} />
                  <span className="leading-relaxed">{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>

        {/* Generic benefits */}
        <motion.div {...reveal} className="mt-16">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Adapts to how you work</div>
          <h2 className="text-2xl font-semibold tracking-tight mb-7">
            Three things every system we build does, regardless of industry
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {BENEFITS.map((b, i) => (
              <motion.div
                key={b.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: i * 0.08, ease: "easeOut" }}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 mb-4">
                  <b.icon className="h-4 w-4 text-teal-400" strokeWidth={2.5} />
                </div>
                <div className="font-semibold tracking-tight mb-2">{b.title}</div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-4">{b.body}</p>
                <ul className="space-y-1.5">
                  {b.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <Check className="h-3.5 w-3.5 flex-none text-teal-500 mt-px" strokeWidth={3} />
                      {p}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Platform note */}
        <motion.div {...reveal} className="mt-12 rounded-2xl bg-slate-900 text-slate-100 p-8 sm:p-10">
          <div className="max-w-2xl">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">Platform independent</div>
            <h2 className="text-2xl font-semibold tracking-tight mb-3">
              Built for your workflow, not the other way around
            </h2>
            <p className="text-slate-400 leading-relaxed mb-6">
              Every system you see simulated here can be built on the platform that fits your team best.
              We pick whatever's fastest to build on, easiest for your team to adopt, and powerful enough
              for the automations you need, with no default and no vendor lock-in. The architecture, logic, and
              automations we design are transferable. You own the system. The platform is just where it lives.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              {[
                "No-code interface your team can edit themselves",
                "Connects to your existing tools via API",
                "Works on mobile, tablet, and desktop",
                "Dashboards your leadership can actually read",
                "Built in 30 days",
                "Full documentation, and you own it once it's paid for",
              ].map((p) => (
                <div key={p} className="flex items-start gap-2 text-sm text-slate-300">
                  <Check className="h-4 w-4 flex-none text-teal-400 mt-0.5" strokeWidth={2.5} />
                  {p}
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <motion.a whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} href="/calculator?step=buildplan" className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400">
                Start Your Build Plan <ArrowRight className="h-4 w-4" />
              </motion.a>
              <motion.a whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} href="/calculator" className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-6 py-3 text-sm font-semibold text-slate-300 hover:border-slate-500 hover:text-white">
                Get your free audit first
              </motion.a>
            </div>
          </div>
        </motion.div>

        {/* Footer */}
        <motion.div {...reveal} className="mt-10 border-t border-slate-200 dark:border-slate-700 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <WordMark className="opacity-40 scale-75 origin-left" />
        </motion.div>

      </div>
    </div>
  );
}
