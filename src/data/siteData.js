// --
// src/data/siteData.js - single source of truth for site copy & config.
// (Hero graph nodes + cards live in ./heroGraph.js; Products/Modal content
//  lives in ../components/productsData.js)
//
// There's ZERO React in this file - it's just plain data (arrays of objects and
// strings). Each `export const X = ...` publishes one named value that a
// component imports (e.g. `import { STATS } from '../data/siteData'`) and then
// .map()s over to render UI. Keeping copy here means editing text/config never
// requires touching component logic - a core convention of this codebase.
//
// Every slot still waiting for real content is listed, with its exact field, in
// docs/CONTENT-CHECKLIST.md.
// --

// --
// SHARED FACTS - each one is defined ONCE, here, and everything that states it
// derives from it. Change a value below and every section that quotes it
// follows, including the pages outside React: vite.config.js stamps COMPANY and
// the HQ office into index.html (canonical, og:/twitter: URLs, JSON-LD,
// <noscript>) and into dist/robots.txt, dist/sitemap.xml and dist/404.html.
// --

export const COMPANY = {
  name: "NEOSYS",
  legalName: "NEOSYS Software LLC",
  // DOMAIN ASSUMPTION: inferred from the office emails and the legacy
  // neosys.com site. No trailing slash.
  siteUrl: "https://www.neosys.com",
  salesEmail: "sales@neosys.com",
  // Short descriptor under the footer wordmark (mobile only).
  tagline: "Fully integrated software for advertising agencies.",
};

// Headline numbers quoted in more than one section. Strings, not numbers, so
// "25+" / "1,200+" style values work.
export const FACTS = {
  // Stats band + Reach grid.
  years: "25+",
  // Stats band, Reach grid, News "Regional expansion" badge, CTA sentence.
  // TODO: unverified count, parked as a "?" run of the same width. Old copy: "18+"
  countries: "???",
  // Reach grid. TODO: unverified. Old copy: "5". Once the London and New York
  // entries in OFFICES are real (or removed), this can become
  // String(OFFICES.length) so the number always matches the map.
  offices: "?",
};

// The nav bar links. Each object is { href, label }: href is the in-page anchor
// (#products scrolls to the section with id="products"), label is the visible text.
export const NAV_LINKS = [
  { href: "#products", label: "Platform" },
  { href: "#social-proof", label: "Clients" },
  { href: "#pricing", label: "Pricing" },
  { href: "#news", label: "News" },
  { href: "#reach", label: "Global" },
  { href: "#offices", label: "Contact" },
];

// --
// SECTION COPY - headings and short copy for each section, in page order.
// Shape: `eyebrow` is the small orange label above a heading; `titleLines` is
// the big heading, ONE ARRAY ENTRY PER LINE (rendered with a <br /> between
// them by <TitleLines>), typed in caps to match the .section-title look.
// Lists (stats, clients, plans, cards, offices) have their own exports below.
// --

// Hero.jsx. The last headline line is `titleEm`, set in the accent colour.
export const HERO_COPY = {
  eyebrow: "Software for the advertising world",
  titleLines: ["RUN YOUR", "AGENCY"],
  // TODO: stale hero copy, awaiting a rewrite ("Rethink the first big words in
  // the hero section"). The "?" run preserves the original character count so
  // the layout still reads true. Old copy: "SMARTER."
  titleEm: "????????",
  sub: "Fully integrated software for advertising agencies, media buyers and sellers, from campaign bookings to finance, in one connected platform.",
  primaryCta: "Get a Demo",
  secondaryCta: "Explore Platform",
};

// Stats.jsx. Mobile only: desktop shows the numbers bare.
export const STATS_HEADER = {
  title: "TRUSTED ACROSS THE INDUSTRY",
};

// Products.jsx.
export const PRODUCTS_HEADER = {
  eyebrow: "The Platform",
  titleLines: ["EVERYTHING YOUR AGENCY", "NEEDS IN ONE PLACE."],
};

// SocialProof.jsx (client ticker). `note` sits beside the heading.
export const SOCIAL_PROOF_HEADER = {
  eyebrow: "Trusted By",
  titleLines: ["WORLD-CLASS", "AGENCIES."],
  note: "Some of the most recognised agency networks globally run on NEOSYS.",
};

// Pricing.jsx. `popularBadge` labels whichever plan has popular: true.
export const PRICING_HEADER = {
  eyebrow: "Pricing",
  titleLines: ["SIMPLE, TRANSPARENT", "PRICING."],
  popularBadge: "Most Popular",
};

// News.jsx (still about e-invoicing compliance; see NEWS_CARDS).
export const NEWS_HEADER = {
  eyebrow: "Regulatory Compliance",
  titleLines: ["FUTURE-PROOF", "BY DESIGN."],
  desc: "Governments across the Gulf are mandating e-invoicing. NEOSYS is already there, keeping your agency compliant without changing how you work.",
};

// Reach.jsx (orange band).
export const REACH_HEADER = {
  eyebrow: "Global Presence",
  titleLines: ["BUILT IN UK.", "SCALED GLOBALLY."],
  body: "From our hub in Dubai to offices in Cyprus and distribution partners across Asia Pacific, NEOSYS is wherever your agency operates.",
};

// WorldMap.jsx (#offices, the nav's "Contact" target). The contact block
// beside the heading prints OFFICES[0]'s email/phone; this is only its label.
export const OFFICES_HEADER = {
  eyebrow: "Where we are",
  titleLines: ["FIND US", "ON THE MAP."],
  contactLabel: "Get in touch",
};

// CTA.jsx. demoCta opens the modal in 'demo' mode, salesCta in 'sales' mode.
export const CTA_COPY = {
  eyebrow: "Get started",
  titleLines: ["READY TO TRANSFORM", "YOUR AGENCY?"],
  sub: `Join agencies and media companies across ${FACTS.countries} countries who run their operations on NEOSYS.`,
  demoCta: "Request a Demo",
  salesCta: "Contact Sales",
};

// The four headline numbers in the Stats band. Consumed by Stats.jsx.
export const STATS = [
  { num: FACTS.years, desc: "Years serving the advertising industry" },
  { num: FACTS.countries, desc: "Countries with active clients" },
  // TODO: stale stat -- "3 modules" is no longer a differentiator on its own, so
  // it is parked as a "?" run preserving the original character count. Old copy:
  //   { num: "3", desc: "Fully integrated modules in one platform" },
  { num: "?", desc: "????? ?????????? ??????? ?? ??? ????????" },
  // TODO: stale stat -- everything is web-based now, so there is no claim left
  // to make here. Parked whole, "?" runs preserving the original widths. Old copy:
  //   { num: "100%", desc: "Web-based access from anywhere" },
  { num: "????", desc: "????????? ?????? ???? ????????" },
];

// Client names for the SocialProof ticker. Deliberately long/repetitive so the
// scrolling row always overflows the screen (SocialProof also repeats it further).
export const CLIENTS = [
  "OMNICOM",
  "BlueApple",
  "Bates Dubai",
  "Orange UAE",
  "Adline Kuwait",
  "Empire",
  "C2 Communications",
  "Watermelon",
  "MGG",
  "Publiscreen KSA",
  "Nebula",
  "Bates Saudi",
  "Pegasi",
  "Orange BAH",
  "Adline Bahrain",
  "NDR",
  "WMPlus",
  "DDB",
  "Patsalides",
  "C2 KSA",
  "Onefiftyseven",
  "Bates Kuwait",
  "Publiscreen",
  "Zeenah",
  "MGG-Centauro",
  "Adline Dubai",
  "Orange KSA",
  "Gambit",
  "UMS",
  "Adline BMS",
  "NPA",
  "Watermark",
  "Medialine",
  "Adline Nasher",
];

// Country cards for the News section (News.jsx). `flag` is a code into
// FLAG_SVGS (src/data/flagSvgs.js) - an ISO country code or 'globe' - rendered
// as an inline SVG by <Flag>, NOT an emoji (Windows can't display flag emoji).
// Two behaviour-driving fields: `badgeType` ('live' > green badge, else 'soon')
// and `span` (true > the card stretches full grid width).
export const NEWS_CARDS = [
  {
    flag: "SA",
    title: "SAUDI ARABIA: ZATCA",
    body: "Fully compliant with Fatoorah Phase 1 & 2. Generate ZATCA-compliant XML invoices and submit directly to the authority's portal from within NEOSYS.",
    badge: "Live & Compliant",
    badgeType: "live",
    span: false,
  },
  {
    flag: "AE",
    title: "UAE: E-INVOICING",
    body: "The UAE Federal Tax Authority is rolling out mandatory e-invoicing. NEOSYS is preparing full compliance so your business is ready well ahead of the deadline.",
    badge: "Coming 2027",
    badgeType: "soon",
    span: false,
  },
  {
    flag: "globe",
    title: "REGIONAL EXPANSION",
    body: "From United States to Malaysia, NEOSYS adapts to local tax and invoicing requirements. Our compliance roadmap follows wherever your agency grows, so you never have to worry about falling behind local regulations.",
    badge: `Active in ${FACTS.countries} Countries`,
    badgeType: "live",
    span: true,
  },
];

// Reach.jsx: the little number grid beside the office tags. (The tags
// themselves are REACH_OFFICES, derived from OFFICES further down.)
export const REACH_STATS = [
  { num: FACTS.countries, label: "Countries" },
  { num: FACTS.offices, label: "Office locations" },
  { num: FACTS.years, label: "Years expertise" },
  // TODO: stale stat, parked whole (see the matching STATS entry above).
  // Old copy: { num: "100%", label: "Web-based" },
  { num: "????", label: "?????????" },
];

// WorldMap.jsx: office pins + contact cards. `lat`/`lon` place each pin via the
// same equirectangular projection WorldMap uses for the dot grid; `code` indexes
// FLAG_SVGS (src/data/flagSvgs.js) for the inline <Flag>. Dubai / Cyprus /
// Singapore details are REAL (from the legacy neosys.com Contact page). UK & US
// are PLACEHOLDERS - edit the address/phone freely; the phone numbers use
// officially-reserved fiction ranges so they can never dial a real line.
//
// OFFICES[0] is the HQ: WorldMap's "Get in touch" block, the footer copyright
// and the pages outside React (index.html JSON-LD + <noscript>, 404.html) all
// read it. Optional `reachLabel`: the shorter tag the Reach section shows
// instead of `city` (the placeholder offices are named by country there).
export const OFFICES = [
  {
    code: "AE",
    city: "Dubai, UAE",
    role: "Headquarters",
    lat: 25.2,
    lon: 55.27,
    address: ["201, Lama Building", "Al Barsha 1", "PO Box 71210", "Dubai, U.A.E."],
    phone: "+971 4 422 7161",
    email: COMPANY.salesEmail,
  },
  {
    code: "GB",
    city: "London, UK", // PLACEHOLDER office
    reachLabel: "United Kingdom",
    role: "Office",
    lat: 51.51,
    lon: -0.13,
    address: ["1 Fore Street Avenue", "London EC2Y 9DT", "United Kingdom"],
    phone: "+44 20 7946 0000", // Ofcom-reserved fictional range
    email: "uk@neosys.com",
  },
  {
    code: "CY",
    city: "Nicosia, Cyprus",
    role: "Office",
    lat: 35.17,
    lon: 33.36,
    address: ["PO Box 24324", "1703 Nicosia", "Cyprus"],
    phone: "+357 22 77 3402",
    email: COMPANY.salesEmail,
  },
  {
    code: "US",
    city: "New York, USA", // PLACEHOLDER office
    reachLabel: "United States",
    role: "Office",
    lat: 40.71,
    lon: -74.01,
    address: ["1330 Avenue of the Americas", "New York, NY 10019", "United States"],
    phone: "+1 212 555 0100", // 555-01xx reserved fictional range
    email: "us@neosys.com",
  },
  {
    code: "SG",
    city: "Singapore",
    role: "Distributor",
    lat: 1.35,
    lon: 103.82,
    address: [
      "xEdge Consultancy Pte Ltd",
      "60 Kaki Bukit Place",
      "Eunos Techpark",
      "#05-13, Lobby A",
      "Singapore 415979",
    ],
    phone: "+65 6743 1902",
    email: COMPANY.salesEmail,
  },
];

// Reach.jsx: one flag + label tag per office, derived from OFFICES so adding,
// removing or reordering an office updates both sections at once.
export const REACH_OFFICES = OFFICES.map((o) => ({
  code: o.code,
  label: o.reachLabel ?? o.city,
}));

// The three pricing tiers (Pricing.jsx). Card ORDER on screen is this array's
// order - Enterprise sits in the middle so the highlighted tier is centred, with
// Professional to its right. That is a DESKTOP-GRID ordering; the mobile
// carousel re-sequences it - see PRICING_PLANS_MOBILE_ORDER below.
// Behaviour-driving flags: `popular` (the highlighted
// card - orange glow, "Most Popular" badge, ASCII halo), `customPrice` (shows the
// price as plain text instead of a "$" figure and routes its button to the
// 'sales' modal rather than 'demo'). Both sit on Enterprise.
export const PRICING_PLANS = [
  {
    plan: "Starter",
    price: "200",
    period: "per month",
    features: [
      "1 module (Media, Jobs, or Finance)",
      "Up to 5 users",
      "Standard reporting & dashboards",
      "Email support",
      // TODO: stale "web-based" selling point (everything is web-based now).
      // Old copy: "Web-based access",
      "????????? ??????",
    ],
    cta: "Get Started",
    popular: false,
  },
  {
    plan: "Enterprise",
    price: "Custom",
    period: "tailored to your agency",
    features: [
      "Unlimited users & modules",
      "Dedicated account manager",
      "Custom integrations & data migration",
      "SLA-backed uptime guarantee",
      "On-premise or private cloud option",
      "Training & certification program",
    ],
    cta: "Contact Sales",
    popular: true,
    customPrice: true,
  },
  {
    plan: "Professional",
    price: "600",
    period: "per month",
    features: [
      "All 3 modules: Media, Jobs & Finance",
      "Up to 25 users",
      "Advanced reporting & custom dashboards",
      "Priority support & onboarding",
      "Multi-currency operations",
      "API access & integrations",
    ],
    cta: "Get Started",
    popular: false,
  },
];

// Mobile card order.
//
// The array above is sequenced for the DESKTOP three-column grid, where the
// middle column is a position of emphasis and Enterprise is centred in it. A
// phone gets a one-card-at-a-time carousel instead, and a linear swipe sequence
// has no middle - it only has an order. Read in that order the desktop array
// says $200 > Custom > $600, which is not a price ladder and reads as a
// mistake rather than as emphasis.
//
// So mobile re-sequences to Starter > Professional > Enterprise: ascending, with
// the quote-based tier last, where a tier you have to call about belongs. The
// `popular` flag still does the emphasising (glow + badge), and it travels with
// the card, so Enterprise stays visibly the highlighted one without needing to
// be in the middle.
//
// Names, not indices: reordering or renaming a plan above should fail loudly
// here rather than silently shuffle the carousel.
export const PRICING_PLANS_MOBILE_ORDER = [
  "Starter",
  "Professional",
  "Enterprise",
];

// Footer.jsx. Down here rather than with the other section copy because it
// reads OFFICES (the HQ city), which has to be declared first. The year is
// the visitor's current year, so it never goes stale.
export const FOOTER_COPY = {
  tagline: COMPANY.tagline,
  copyright: `© ${new Date().getFullYear()} ${COMPANY.legalName}. ${OFFICES[0].city} · All rights reserved.`,
};
