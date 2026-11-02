/**
 * productsData.js
 * --
 * Single source of truth for the Products section and Explore Modal.
 *
 *   import { PRODUCTS, PANEL_CONTENT, TABS, TAB_LABELS, MODULE_ACCENTS } from './productsData'
 *
 * HOW THE DATA FLOWS
 * --
 *   PRODUCTS[key]      > tab bar, overview section, ExploreModal left column
 *   PANEL_CONTENT[key] > MockupPanel right column (charts, pipelines, rings, rows)
 *   getPanelVideo()    > if a video is set, it replaces that MockupPanel
 *
 * QUICK REFERENCE - WHERE TO EDIT
 * --
 * > RENAME A TAB         > TAB_LABELS[key]
 * > REORDER TABS         > TABS array order
 * > CHANGE MODULE COLOUR > MODULE_ACCENTS[key] (PRODUCTS[key].moduleAccent
 *                          reads it, so there is only one place to edit)
 * > REPLACE A PANEL WITH  > PRODUCTS[key].video = { src, poster } (whole module)
 *   REAL VIDEO               or PRODUCTS[key].steps[n].video (one step)
 * > ADD A MODULE         > new key in PRODUCTS + PANEL_CONTENT + TABS
 *                          + TAB_LABELS + MODULE_ACCENTS
 * > ADD A STEP           > push to PRODUCTS[key].steps[] AND
 *                          PANEL_CONTENT[key][] at the SAME index
 * > REMOVE A STEP        > splice from both arrays at the same index
 * > CHANGE STEP TEXT     > PRODUCTS[key].steps[n].headline / .body / .dataCallout
 * > CHANGE PANEL DATA    > PANEL_CONTENT[key][n].chart / .pipeline / .ring / .rows
 * > CHANGE FLOAT CARDS   > PRODUCTS[key].steps[n].floatCards[]
 * > CHANGE OVERVIEW FEAT > PRODUCTS[key].features[]
 * --
 *
 * FOR THE REACT-CURIOUS: there is NO React in this file. It's a plain data module -
 * just `export const` declarations holding nested objects/arrays. The Products and
 * MockupPanel components `import` these and render them (mostly via `.map`). Keeping
 * the copy here, separate from the JSX, is the project's core convention: you can
 * rewrite all the marketing content by editing data, never touching component logic.
 *
 * Two shapes worth knowing:
 *  • The three top-level exports keyed by module id ('media'|'jobs'|'finance') are
 *    OBJECTS-OF-OBJECTS - look a module up by key, e.g. PRODUCTS['media'].
 *  • Every `icon:` field is a STRING of raw SVG path markup (not JSX). A component
 *    injects it inside an <svg> wrapper, which is why it's inner elements only.
 */

// --
// TAB CONFIG
// --

/** Order of tabs rendered left-to-right in the tab bar. */
export const TABS = ["media", "jobs", "finance"];

/** Display label shown in the tab bar. Edit to rename a tab. */
export const TAB_LABELS = {
  media: "MEDIA",
  jobs: "JOBS",
  finance: "FINANCE",
};

/**
 * Accent hex per module.
 * Drives tab indicator, explore button, modal badge, panel bars/ring/pulse/dots,
 * float card labels, callout values, step bullets, progress bar.
 */
export const MODULE_ACCENTS = {
  media: "#ff6428",
  jobs: "#4a9eff",
  finance: "#2ee66b",
};

// --
// PANEL VIDEO
// The drawn MockupPanels are stand-ins for looped footage of the real software.
// A video is { src, poster }:
//   src    - path under public/, e.g. "/videos/media-overview.mp4". H.264 MP4
//            plays everywhere; keep it short, silent (it is always muted) and
//            small (aim for under ~3 MB per clip, 1280px wide is plenty).
//   poster - still image shown before playback, while it loads, and to
//            reduced-motion visitors (who get play controls instead of autoplay),
//            e.g. "/videos/media-overview.jpg".
// Two levels, most specific wins:
//   PRODUCTS[key].steps[n].video  - just that step (the overview uses step 0)
//   PRODUCTS[key].video           - every step of the module without its own
// A step can set `video: null` to keep the drawn panel even when the module has
// a default video. Nothing set anywhere = the drawn panel, as today.
// --

export function getPanelVideo(moduleId, stepIndex) {
  const product = PRODUCTS[moduleId];
  if (!product) return null;
  const step = product.steps?.[stepIndex];
  // `in` (not ??) so an explicit step-level null can opt out of the default.
  if (step && "video" in step) return step.video ?? null;
  return product.video ?? null;
}

// --
// PRODUCTS
// Step content + overview features - drives the ExploreModal left column
// and the section overview grid.
// --

export const PRODUCTS = {
  // --
  // MEDIA BUYING & SELLING
  // 8 steps, indices 0–7
  // PANEL_CONTENT.media[] must have 8 entries at indices 0–7
  // --
  media: {
    id: "media",
    // Pinned data cards floated over the overview mockup - the hero’s
    // AdCard, reused (see Products.jsx). Two per module is the ceiling before
    // they crowd the panel. `at` is any CSS inset pair, resolved against
    // .overviewRight; negative values let a card hang off the panel edge.
    adCards: [
      {
        title: "INSERTION ORDER",
        body: "MBC Prime · Q2 Dubai",
        strong: "AED 184,000",
        at: { top: "19%", right: "-6%" },
      },
      {
        title: "RATE CARD",
        body: "Agency net · auto-applied",
        strong: "12 vehicles",
        at: { top: "66%", left: "-6%" },
      },
    ],
    // Real-software footage for this module's panel. null = the drawn
    // MockupPanel. Set { src, poster } (files in public/videos/) to replace it
    // on EVERY step; a step's own `video` overrides this one. See getPanelVideo.
    video: null,
    moduleAccent: MODULE_ACCENTS.media,
    displayName: "Media Buying & Selling",

    desc: "Still re-entering the same data across plans, orders and invoices in spreadsheets? The Media Buying & Selling System captures it once - whether you buy, sell, or run a multi-department agency.",

    steps: [
      // -- step 0 --
      {
        num: "01",
        headline:
          "Plan cohesive, integrated media campaigns in a few simple steps.",
        body: "Use NEOSYS to build cohesive media schedules brand by brand and period by period: month by month or a full year at a time. Copy an existing schedule to draft the next campaign in minutes, and move schedule data in and out of Excel whenever you need to work outside the system.",
        icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 22V9"/><path d="M15 22V9"/><path d="M16 2v2"/><path d="M8 2v2"/>',
        dataCallout: { value: "∞", label: "MEDIA VEHICLES: USER-DEFINED" },
        floatCards: [
          {
            label: "PLAN BY",
            value: "PERIOD",
            unit: "month / year",
            chart: [8, 11, 10, 16, 14, 21, 25, 23, 31, 36, 34, 42, 47, 52],
            status: "nominal",
          },
          {
            label: "EXCEL I/O",
            value: "IN",
            unit: "+ out",
            chart: [2, 3, 3, 5, 4, 7, 8, 7, 10, 12, 11, 14, 15, 18],
            status: "nominal",
          },
        ],
      },

      // -- step 1 --
      {
        num: "02",
        headline:
          "Media Booking Orders generated straight from your schedules, with no re-keying.",
        body: "Media Booking Orders are generated directly from Media Schedules, eliminating manual re-keying of data already captured in the plan and removing the risk of transcription errors. Despatch details are recorded against every order, capturing how and when each order went to the supplier, so nothing falls through the cracks.",
        icon: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
        dataCallout: { value: "0", label: "RE-KEYING FROM SCHEDULE TO ORDER" },
        floatCards: [
          {
            label: "SOURCE",
            value: "AUTO",
            unit: "from schedule",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "DESPATCH LOG",
            value: "PER",
            unit: "order",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },

      // -- step 2 --
      {
        num: "03",
        headline:
          "A powerful Media Diary to follow up and manage every ad in the system.",
        body: "NEOSYS includes a powerful Media Diary so you can filter and order all your ads regardless of source. Follow up executions ad by ad, export to Microsoft Excel, summarise and drill down on totals and sub-totals, and use powerful filtering options to focus on precisely the ads you want.",
        icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
        dataCallout: { value: "1-click", label: "EXPORT TO MICROSOFT EXCEL" },
        floatCards: [
          {
            label: "FILTER BY",
            value: "ANY",
            unit: "parameter",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "DRILL DOWN",
            value: "TOTALS",
            unit: "+ sub-totals",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },

      // -- step 3 --
      {
        num: "04",
        headline:
          "Build your own private media database with rate cards, discounts and more.",
        body: "NEOSYS' media database gives instant access to rate cards with rates, discounts, commission, loadings, charges and tax. Reports and invoices export straight to Excel in one click. Estimates and orders version automatically - every amendment creates a new version, so earlier issues are never lost.",
        icon: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
        dataCallout: {
          value: "1-click",
          label: "EXPORT REPORTS & INVOICES TO EXCEL",
        },
        floatCards: [
          {
            label: "RATE CARD DATA",
            value: "LIVE",
            unit: "access",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "VERSIONING",
            value: "AUTO",
            unit: "on amendment",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },

      // -- step 4 --
      {
        num: "05",
        headline:
          "Voucher copies and broadcast certificates tracked against every booked ad.",
        body: "Voucher copies and broadcast certificates are entered against booked ads, so you invoice clients correctly and authorise supplier payments only for what actually ran. Scanned ad copies are stored against each schedule, and margin analysis reports show exactly what every campaign earned.",
        icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        dataCallout: {
          value: "EVERY",
          label: "AD CERTIFIED BEFORE PAYMENT AUTHORISED",
        },
        floatCards: [
          {
            label: "CERTIFICATES",
            value: "PER AD",
            unit: "tracked",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "VOUCHER TRACKING",
            value: "LIVE",
            unit: "vs booked",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },

      // -- step 5 --
      {
        num: "06",
        headline:
          "All invoices generated automatically: financial entries posted with no re-entry.",
        body: "Invoices generate automatically from the Media System, removing manual re-keying and its errors. Print or export to Excel, invoice all ads or only certified ones, split by media, control what appears on the invoice, and issue credit notes automatically. Entries post to accounting with supplier cost accrual.",
        icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
        dataCallout: { value: "0", label: "MANUAL DATA ENTRIES TO FINANCE" },
        floatCards: [
          {
            label: "INVOICE MODES",
            value: "ALL",
            unit: "or certified-only",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "CREDIT NOTES",
            value: "AUTO",
            unit: "generated",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },

      // -- step 6 --
      {
        num: "07",
        headline:
          "Comprehensive Billing Analysis reports for powerful post-buy analytics.",
        body: "NEOSYS tracks results from each ad and gives comprehensive and powerful Billing Analysis for post-buy analytics to help you get the most from every spend. Reports are ready to go out of the box and can be customised to suit your agency's needs.",
        icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
        dataCallout: {
          value: "EVERY",
          label: "AD TRACKED FOR POST-BUY ANALYTICS",
        },
        floatCards: [
          {
            label: "REPORTS",
            value: "CUSTOM",
            unit: "configurable",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "BILLING DATA",
            value: "PER AD",
            unit: "granularity",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },

      // -- step 7 --
      {
        num: "08",
        headline:
          "Digital assets, client records, supplier data and multiple markets, all in one system.",
        body: "Scanned ad copies and material are stored against each schedule number, viewable whenever you need them. The client database handles multiple brands per client, each with its own currency, payment terms, fees and discounts. Vendor details are entered once and reused, across every currency, market and office.",
        icon: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 0 2 2z"/>',
        dataCallout: {
          value: "∞",
          label: "BRANDS PER CLIENT, MARKETS, CURRENCIES",
        },
        floatCards: [
          {
            label: "ASSET TYPES",
            value: "ALL",
            unit: "digital formats",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
          {
            label: "VENDOR ENTRY",
            value: "ONCE",
            unit: "reuse always",
            chart: [1, 1, 1, 1, 1, 1],
            status: "nominal",
          },
        ],
      },
    ],

    features: [
      {
        title: "Cutting-edge Planning Tools",
        body: "Plan cohesive campaigns by week, month or year. Generate client alternatives from strategic plans in minutes.",
        icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 22V9"/><path d="M15 22V9"/>',
      },
      {
        title: "Booking Orders from Schedules",
        body: "Generated directly from media schedules with despatch recorded per order, and no re-keying of plan data.",
        icon: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
      },
      {
        title: "Voucher & Certificate Control",
        body: "Voucher copies and broadcast certificates recorded against booked ads, so you invoice clients and pay suppliers only for what ran.",
        icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
      },
      {
        title: "Auto Invoicing",
        body: "Invoices generated automatically with financial entries posted to accounting, with zero manual re-entry.",
        icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
      },
    ],
  },

  // --
  // JOB COSTING & BILLING
  // 6 steps, indices 0–5
  // PANEL_CONTENT.jobs[] must have 6 entries at indices 0–5
  // --
  jobs: {
    id: "jobs",
    // Pinned data cards floated over the overview mockup - the hero’s
    // AdCard, reused (see Products.jsx). Two per module is the ceiling before
    // they crowd the panel. `at` is any CSS inset pair, resolved against
    // .overviewRight; negative values let a card hang off the panel edge.
    adCards: [
      {
        title: "JOB BRIEF",
        body: "JB-2026-0341 · Approved",
        strong: "Saatchi & Saatchi",
        at: { top: "19%", right: "-6%" },
      },
      {
        title: "ESTIMATE",
        body: "Creative + production",
        strong: "AED 96,500",
        at: { top: "66%", left: "-6%" },
      },
    ],
    // Real-software footage for this module's panel. null = the drawn
    // MockupPanel. Set { src, poster } (files in public/videos/) to replace it
    // on EVERY step; a step's own `video` overrides this one. See getPanelVideo.
    video: null,
    moduleAccent: MODULE_ACCENTS.jobs,
    displayName: "Job Costing & Billing",

    desc: "Estimates, purchase orders and creative workflows managed in minutes instead of on paper job cards - every department seeing the same job, online, the moment it is briefed.",

    steps: [
      // -- step 0 --
      {
        num: "01",
        headline:
          "Job Briefs open a unique job file shared instantly across all departments.",
        body: "No more paper job cards: everything is created, managed and shared online, instantly. A Job Brief entered online generates a unique job number used throughout the job. Creative, production, account management and finance all gain visibility the moment the brief exists - no paper trail, no delay.",
        icon: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
        dataCallout: { value: "∞", label: "CONCURRENT JOBS MANAGED" },
        floatCards: [
          {
            label: "JOB CREATION",
            value: "INSTANT",
            unit: "on brief",
            chart: [1, 2, 2, 4, 3, 5, 7, 6, 9, 11, 10, 13, 15, 17],
            status: "nominal",
          },
          {
            label: "DEPARTMENTS",
            value: "ALL",
            unit: "notified",
            chart: [1, 1, 2, 2, 4, 3, 5, 6, 6, 8, 9, 9, 11, 12],
            status: "nominal",
          },
        ],
      },

      // -- step 1 --
      {
        num: "02",
        headline:
          "Estimates and quotations built from supplier costs and internal time charges.",
        body: "NEOSYS lets you quickly quote clients with estimates prepared and issued for approval. Estimates move through a controlled lifecycle of draft, issued, approved, delivered and invoiced, and can carry internal cost lines that stay hidden from the client-facing quotation. Every amendment creates a new version, so nothing is ever lost.",
        icon: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
        dataCallout: { value: "NEW", label: "VERSION ON EVERY AMENDMENT" },
        floatCards: [
          {
            label: "LIFECYCLE",
            value: "5",
            unit: "statuses",
            chart: [2, 4, 5, 7, 8, 10],
            status: "nominal",
          },
          {
            label: "VERSIONING",
            value: "AUTO",
            unit: "on amendment",
            chart: [1, 1, 2, 3, 5, 8],
            status: "nominal",
          },
        ],
      },

      // -- step 2 --
      {
        num: "03",
        headline:
          "Purchase orders raised against every job, with supplier costs accrued automatically.",
        body: "Raise purchase requests and purchase orders against each job, and convert an order to a purchase invoice without re-entering it. Committed costs accrue to the job as work in progress, so the true cost picture is in the system long before the supplier's paperwork arrives.",
        icon: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
        dataCallout: { value: "0", label: "RE-ENTRY FROM ORDER TO INVOICE" },
        floatCards: [
          {
            label: "PO → INVOICE",
            value: "1-step",
            unit: "conversion",
            chart: [3, 5, 6, 8, 9, 10],
            status: "nominal",
          },
          {
            label: "COST ACCRUAL",
            value: "WIP",
            unit: "per job",
            chart: [2, 4, 6, 7, 8, 10],
            status: "nominal",
          },
        ],
      },

      // -- step 3 --
      {
        num: "04",
        headline:
          "Every job task allocated, tracked and alerted, from brief to delivery.",
        body: "Job briefs flow to account executives, who open new jobs with a single click. Tasks are allocated to team members through My Jobs, and NEOSYS emails an alert the moment a task is allocated or its status changes, whether started, completed, suspended or cancelled, so the whole team always knows where every job stands.",
        icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
        dataCallout: { value: "EMAIL", label: "ALERTS ON EVERY TASK CHANGE" },
        floatCards: [
          {
            label: "TASK STATUS",
            value: "4",
            unit: "states tracked",
            chart: [2, 3, 5, 6, 8, 9],
            status: "nominal",
          },
          {
            label: "TASK ALERTS",
            value: "EMAIL",
            unit: "on change",
            chart: [1, 2, 3, 4, 5, 6],
            status: "nominal",
          },
        ],
      },

      // -- step 4 --
      {
        num: "05",
        headline: "Timesheets capture every hour spent on every job.",
        body: "NEOSYS Timesheets record the hours your team spends against each job, entered directly or with a built-in timer and autosaved as people work. Timesheet analysis reports show where the hours actually went, job by job and person by person, giving you an evidence base for scoping and quoting future work.",
        icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        dataCallout: { value: "EVERY", label: "HOUR RECORDED AGAINST A JOB" },
        floatCards: [
          {
            label: "ENTRY MODE",
            value: "TIMER",
            unit: "or manual",
            chart: [6, 7, 8, 9, 9, 10],
            status: "nominal",
          },
          {
            label: "AUTOSAVE",
            value: "ON",
            unit: "as you work",
            chart: [2, 3, 4, 5, 7, 9],
            status: "nominal",
          },
        ],
      },

      // -- step 5 --
      {
        num: "06",
        headline:
          "Client billing generated from approved estimates, with full margin reporting.",
        body: "Client invoices are generated from approved estimates with no manual compilation, while purchase orders accrue actual costs against the job. Billing, costing and margin analysis reports show income, cost, margin and margin % for every job, so you know exactly how profitable each engagement was.",
        icon: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
        dataCallout: { value: "0", label: "MANUAL BILLING ENTRIES" },
        floatCards: [
          {
            label: "INVOICE SOURCE",
            value: "EST.",
            unit: "approved",
            chart: [3, 4, 6, 7, 9, 10],
            status: "nominal",
          },
          {
            label: "MARGIN REPORT",
            value: "PER JOB",
            unit: "income vs cost",
            chart: [2, 4, 5, 7, 8, 10],
            status: "nominal",
          },
        ],
      },
    ],

    features: [
      {
        title: "Instant Job Files",
        body: "A unique job number is created on brief and shared across all departments instantly, with no paper job cards.",
        icon: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
      },
      {
        title: "Accurate Estimates",
        body: "Controlled draft-to-invoiced lifecycle with hidden internal cost lines. Every amendment creates a new version.",
        icon: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
      },
      {
        title: "Purchase Orders",
        body: "Versioned POs raised per job with one-step conversion to purchase invoices, and costs accrued to the job as WIP.",
        icon: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
      },
      {
        title: "Job Profitability",
        body: "Billing, costing and margin analysis per job: income, cost, margin and margin % at any time.",
        icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
      },
    ],
  },

  // --
  // ACCOUNTING & FINANCE
  // 6 steps, indices 0–5
  // PANEL_CONTENT.finance[] must have 6 entries at indices 0–5
  // --
  finance: {
    id: "finance",
    // Pinned data cards floated over the overview mockup - the hero’s
    // AdCard, reused (see Products.jsx). Two per module is the ceiling before
    // they crowd the panel. `at` is any CSS inset pair, resolved against
    // .overviewRight; negative values let a card hang off the panel edge.
    adCards: [
      {
        title: "COST JOURNAL",
        body: "Auto-posted from Media",
        strong: "0 re-entries",
        at: { top: "19%", right: "-6%" },
      },
      {
        title: "AGED RECEIVABLES",
        body: "30 / 60 / 90 · live",
        strong: "AED 1.42M",
        at: { top: "66%", left: "-6%" },
      },
    ],
    // Real-software footage for this module's panel. null = the drawn
    // MockupPanel. Set { src, poster } (files in public/videos/) to replace it
    // on EVERY step; a step's own `video` overrides this one. See getPanelVideo.
    video: null,
    moduleAccent: MODULE_ACCENTS.finance,
    displayName: "Accounting & Finance",

    desc: "Double-entry accounting that integrates with the Media and Job Costing systems. Billing and cost journals generate themselves, so finance handles receipts, payments and reporting - not re-entry.",

    steps: [
      // -- step 0 --
      {
        num: "01",
        headline:
          "All billing and cost journals generated automatically, with zero re-entry from operations.",
        body: "Billing and cost journals generate automatically from the Media and Job Costing systems, so finance manages receipts and payments instead of re-keying data. Every entry posts to the ledger with its source reference intact, giving you a complete, traceable audit trail and zero duplicate entry.",
        icon: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
        dataCallout: { value: "0", label: "DUPLICATE DATA ENTRIES" },
        floatCards: [
          {
            label: "AUTO-POSTED",
            value: "100%",
            unit: "of journals",
            chart: [4, 5, 5, 7, 6, 8, 9, 9, 11, 12, 12, 14, 15, 16],
            status: "nominal",
          },
          {
            label: "AUDIT TRAIL",
            value: "FULL",
            unit: "every entry",
            chart: [9, 10, 9, 10, 10, 9, 10, 10, 10, 9, 10, 10, 10, 10],
            status: "nominal",
          },
        ],
      },

      // -- step 1 --
      {
        num: "02",
        headline:
          "Accounts Payable managed end-to-end: supplier payments authorised and tracked.",
        body: "The full Accounts Payable cycle, from supplier invoice receipt through matching, approval and payment. Prepare payments and cheques, run unlimited bank accounts in any currency, and print cheques on custom layouts. Post-dated cheques show in your cash forecast, and accruals for uninvoiced activity post automatically.",
        icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        dataCallout: {
          value: "AUTO",
          label: "MEDIA COST ACCRUALS AT MONTH END",
        },
        floatCards: [
          {
            label: "PAYMENT AUTH",
            value: "STAGED",
            unit: "workflow",
            chart: [2, 3, 5, 6, 8, 9],
            status: "nominal",
          },
          {
            label: "ACCRUALS",
            value: "AUTO",
            unit: "month-end",
            chart: [1, 2, 3, 4, 6, 8],
            status: "nominal",
          },
        ],
      },

      // -- step 2 --
      {
        num: "03",
        headline:
          "Accounts Receivable with client ageing, statements and automatic reminders.",
        body: "Every client invoice is tracked from issuance to collection, with live ageing across 30, 60 and 90-day buckets. Receivable Statements and Aged Balance reports come back almost instantly, and statements email in one click. Because invoicing flows from Media and Job Costing, the AR ledger is never out of date.",
        icon: '<polyline points="22 12 16 12 13 21 11 3 8 12 2 12"/>',
        dataCallout: { value: "30/60/90", label: "DAY AGEING BUCKETS: LIVE" },
        floatCards: [
          {
            label: "STATEMENTS",
            value: "AUTO",
            unit: "emailed",
            chart: [2, 4, 5, 7, 8, 10],
            status: "nominal",
          },
          {
            label: "COLLECTIONS",
            value: "LIVE",
            unit: "tracked",
            chart: [3, 4, 6, 7, 8, 9],
            status: "nominal",
          },
        ],
      },

      // -- step 3 --
      {
        num: "04",
        headline:
          "Bank reconciliation and cash management across multiple accounts and currencies.",
        body: "Multiple currencies run simultaneously across markets and offices. Set up unlimited bank accounts in any currency, reconcile them inside NEOSYS, and record client receipts and supplier payments from one interface. Cash Forecast Statements give a forward view of liquidity across every account and currency.",
        icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
        dataCallout: {
          value: "MULTI",
          label: "CURRENCY REVALUATION: AUTOMATIC",
        },
        floatCards: [
          {
            label: "BANK ACCOUNTS",
            value: "ALL",
            unit: "reconciled",
            chart: [3, 5, 6, 8, 9, 10],
            status: "nominal",
          },
          {
            label: "FX REVALUATION",
            value: "AUTO",
            unit: "period-end",
            chart: [1, 2, 4, 6, 8, 10],
            status: "nominal",
          },
        ],
      },

      // -- step 4 --
      {
        num: "05",
        headline:
          "Full general ledger with an unlimited chart of accounts, and no period-close required.",
        body: "No month-end or year-end closing. Start work on a new month or year without closing the prior period, so accounts stay up to the minute and the dead period at every month start disappears. The general ledger supports an unlimited chart of accounts - by account, client, supplier, or any combination.",
        icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
        dataCallout: {
          value: "OPEN",
          label: "NO MANDATORY PERIOD-CLOSE REQUIRED",
        },
        floatCards: [
          {
            label: "ACCOUNTS",
            value: "∞",
            unit: "GL + ledgers",
            chart: [2, 3, 5, 7, 9, 10],
            status: "nominal",
          },
          {
            label: "POSTING",
            value: "ANY",
            unit: "open period",
            chart: [1, 2, 3, 5, 7, 9],
            status: "nominal",
          },
        ],
      },

      // -- step 5 --
      {
        num: "06",
        headline:
          "Management reports, trial balance and financial statements, ready at any time.",
        body: "Trial Balances, Profit & Loss, Balance Sheets, Cash Forecasts, Receivable and Payable Statements and Aged Balances are all available almost instantly, at any point in time, with no period close to wait for. Every report exports to Excel in one click, and VAT and Sales Tax management is built in.",
        icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
        dataCallout: { value: "1-click", label: "EXPORT ANY REPORT TO EXCEL" },
        floatCards: [
          {
            label: "STATEMENTS",
            value: "LIVE",
            unit: "any period",
            chart: [4, 5, 7, 8, 9, 10],
            status: "nominal",
          },
          {
            label: "CONSOLIDATION",
            value: "STMTS",
            unit: "multi-entity",
            chart: [2, 3, 5, 6, 8, 10],
            status: "nominal",
          },
        ],
      },
    ],

    features: [
      {
        title: "Auto Journal Posting",
        body: "All billing and cost journals posted automatically from Media and Job Costing, with zero manual re-entry.",
        icon: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
      },
      {
        title: "Accounts Payable",
        body: "Full AP cycle: invoice matching, approval workflow, cheque printing on custom layouts, and post-dated cheque management.",
        icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
      },
      {
        title: "Accounts Receivable",
        body: "Live client ageing, automatic statements and overdue reminders, reducing debtor days without manual chasing.",
        icon: '<polyline points="22 12 16 12 13 21 11 3 8 12 2 12"/>',
      },
      {
        title: "Management Reporting",
        body: "P&L, balance sheet, trial balance and consolidated financial statements across entities, exportable in one click.",
        icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
      },
    ],
  },
};

// --
// PANEL_CONTENT
// Drives the MockupPanel right column - one object per step, per module.
// Indices must stay in sync with PRODUCTS[key].steps[] above.
//
// Per step choose ONE of:
//   chart    : { label, bars: Array<{ label, value }> }  - relative bar chart
//   pipeline : { steps: Array<{ label, done }> }          - workflow pipeline
//
// Always include:
//   title    : string  - chrome bar heading (ALL CAPS, concise)
//   subtitle : string  - one sentence shown below the chrome bar
//   ring     : { value: number|string, label: string, isText: boolean }
//              isText:true  > value displayed as literal text (ring fully filled)
//              isText:false > value treated as 0–100 > arc fills proportionally
//   rows     : Array<{ name, meta, status, value }>  - 4 table rows ideal
//              status > badge colour (see MockupPanel.module.css badge section):
//                green  > confirmed, approved, live, done, sent, posted, synced, accrued
//                accent > active, ingesting, shortlist
//                yellow > queued, pending, review, in review, paused
//                red    > revision, alert, warning, draft
// --

export const PANEL_CONTENT = {
  // -- MEDIA - 8 steps, indices 0–7 --
  media: [
    // -- panel index 0 - Strategic Planning --
    {
      title: "STRATEGIC MEDIA PLANNING",
      subtitle:
        "Plan by week, month or year, and generate client alternatives from strategic plans",
      chart: {
        label: "SCHEDULES GENERATED THIS MONTH BY MEDIA VEHICLE",
        bars: [
          { label: "PRESS", value: 82 },
          { label: "MAGS", value: 68 },
          { label: "TV", value: 100 },
          { label: "RADIO", value: 54 },
          { label: "OUTDOOR", value: 71 },
          { label: "INTERNET", value: 90 },
        ],
      },
      ring: { value: "LIVE", label: "PLAN STATUS", isText: true },
      rows: [
        {
          name: "Unilever ME: Q3 Brand Campaign",
          meta: "TV + Press · 12 wks · strategic plan",
          status: "approved",
          value: "AED 380K",
        },
        {
          name: "Emaar Properties: Launch Drive",
          meta: "Outdoor + Internet · 6 wks · alt A/B",
          status: "review",
          value: "AED 210K",
        },
        {
          name: "du Telecom: Ramadan Campaign",
          meta: "TV + Radio + Press · 4 wks · detailed",
          status: "approved",
          value: "AED 520K",
        },
        {
          name: "DP World: Corporate Awareness",
          meta: "Mags + Internet · 8 wks · draft",
          status: "draft",
          value: "AED 145K",
        },
      ],
    },

    // -- panel index 1 - Booking Orders --
    {
      title: "MEDIA BOOKING ORDERS",
      subtitle:
        "Generated from Media Schedules, with despatch recorded against every order",
      pipeline: {
        steps: [
          { label: "MEDIA PLAN", done: true },
          { label: "CLIENT APPR.", done: true },
          { label: "BOOKING ORDER", done: true },
          { label: "SUPPLIER CONF.", done: false },
        ],
      },
      ring: { value: 0, label: "MANUAL RE-ENTRIES", isText: true },
      rows: [
        {
          name: "Gulf News: DPS · Sat 14 Sep",
          meta: "ITP Media · despatched 08:31",
          status: "confirmed",
          value: "AED 68,000",
        },
        {
          name: "MBC1: TVC 30sec · Prime Time Mon",
          meta: "MBC Group · despatched 08:32",
          status: "pending",
          value: "AED 115,000",
        },
        {
          name: "Dubai Eye 103.8: Spot 30sec · AM",
          meta: "ARN Radio · despatched 08:33",
          status: "confirmed",
          value: "AED 22,000",
        },
        {
          name: "Choueiri Group: Outdoor SCZ Rd",
          meta: "Choueiri Group · despatched 08:34",
          status: "pending",
          value: "AED 48,000",
        },
      ],
    },

    // -- panel index 2 - Media Diary --
    {
      title: "MEDIA DIARY",
      subtitle:
        "Filter, order and follow up all ads, drill down on totals, export to Excel",
      chart: {
        label: "ADS BY EXECUTION STATUS THIS WEEK",
        bars: [
          { label: "BOOKED", value: 100 },
          { label: "CONFIRMED", value: 84 },
          { label: "EXECUTED", value: 71 },
          { label: "CERTIFIED", value: 58 },
          { label: "INVOICED", value: 49 },
        ],
      },
      ring: { value: "1-click", label: "EXPORT TO EXCEL", isText: true },
      rows: [
        {
          name: "Gulf News: DPS · Sat 14 Sep",
          meta: "Executed · voucher copy received",
          status: "done",
          value: "AED 68,000",
        },
        {
          name: "MBC1: TVC 30sec · Prime Time Mon",
          meta: "Booked · awaiting broadcast cert.",
          status: "pending",
          value: "AED 115,000",
        },
        {
          name: "Dubai Eye: Spot 30sec · Mon AM",
          meta: "Confirmed · on air 07:45",
          status: "active",
          value: "AED 22,000",
        },
        {
          name: "Choueiri: Outdoor SCZ Rd · Oct",
          meta: "Booked · installation pending",
          status: "pending",
          value: "AED 48,000",
        },
      ],
    },

    // -- panel index 3 - Private Media Database --
    {
      title: "PRIVATE MEDIA DATABASE",
      subtitle:
        "Rate cards · discounts · commission · loadings · charges · tax · Excel export",
      chart: {
        label: "DATABASE RECORDS BY SUPPLIER TYPE",
        bars: [
          { label: "PRINT", value: 100 },
          { label: "BROADCAST", value: 88 },
          { label: "OUTDOOR", value: 72 },
          { label: "DIGITAL", value: 95 },
          { label: "RADIO", value: 65 },
        ],
      },
      ring: { value: "1-click", label: "EXPORT TO EXCEL", isText: true },
      rows: [
        {
          name: "Gulf News: Rate Card 2024",
          meta: "Rates · discounts · commission · loadings",
          status: "live",
          value: "View",
        },
        {
          name: "MBC Group: TV Rate Card 2024",
          meta: "Prime time · off-peak · package rates",
          status: "live",
          value: "View",
        },
        {
          name: "Choueiri Group: Outdoor 2024",
          meta: "Dubai · Abu Dhabi · Sharjah sites",
          status: "live",
          value: "View",
        },
        {
          name: "ARN Radio: Rate Card 2024",
          meta: "Dubai Eye · Virgin · Al Arabiya FM",
          status: "live",
          value: "View",
        },
      ],
    },

    // -- panel index 4 - Built-in Safeguards --
    {
      title: "VOUCHERS & CERTIFICATES",
      subtitle:
        "Voucher copies · broadcast certificates · certified ads drive invoicing and payment",
      chart: {
        label: "ADS CERTIFIED VS BOOKED BY VEHICLE (%)",
        bars: [
          { label: "PRESS", value: 68 },
          { label: "TV", value: 82 },
          { label: "RADIO", value: 75 },
          { label: "OUTDOOR", value: 60 },
          { label: "INTERNET", value: 100 },
        ],
      },
      ring: {
        value: "EVERY",
        label: "AD TRACKED TO CERTIFICATE",
        isText: true,
      },
      rows: [
        {
          name: "Gulf News: DPS · Sat 14 Sep",
          meta: "Voucher copy received · scanned",
          status: "done",
          value: "Certified",
        },
        {
          name: "MBC1: TVC 30sec · Prime Mon",
          meta: "Awaiting broadcast certificate",
          status: "pending",
          value: "On hold",
        },
        {
          name: "du Telecom: MBC1 Prime Mon",
          meta: "Certificate received · payment authorised",
          status: "done",
          value: "AED 115K",
        },
        {
          name: "DP World: Mags · Oct edition",
          meta: "Margin analysis: 22% · under review",
          status: "review",
          value: "AED 32K",
        },
      ],
    },

    // -- panel index 5 - Media Invoicing --
    {
      title: "MEDIA INVOICING",
      subtitle:
        "Auto-generated from Media System, with financial entries posted to accounting automatically",
      pipeline: {
        steps: [
          { label: "AD EXECUTED", done: true },
          { label: "CERTIFIED", done: true },
          { label: "INVOICE GEN.", done: true },
          { label: "ACCRUAL POST", done: true },
        ],
      },
      ring: { value: 0, label: "MANUAL ENTRIES TO FINANCE", isText: true },
      rows: [
        {
          name: "INV-0841 · Unilever ME · Q3",
          meta: "Auto-generated · certified ads only",
          status: "sent",
          value: "AED 380K",
        },
        {
          name: "INV-0842 · du Telecom · Ramadan",
          meta: "Auto-generated · split by media",
          status: "sent",
          value: "AED 520K",
        },
        {
          name: "INV-0843 · Emaar · Launch Drive",
          meta: "Certified ads only · split by media",
          status: "pending",
          value: "AED 210K",
        },
        {
          name: "Accrual: MBC Group · Sep",
          meta: "Supplier cost accrual · auto-posted AP",
          status: "posted",
          value: "AED 115K",
        },
      ],
    },

    // -- panel index 6 - Billing Analysis --
    {
      title: "BILLING ANALYSIS",
      subtitle:
        "Comprehensive post-buy analytics, track results from every ad, customisable reports",
      chart: {
        label: "BILLED VS BUDGETED BY MEDIA VEHICLE (AED K)",
        bars: [
          { label: "PRESS", value: 92 },
          { label: "TV", value: 100 },
          { label: "RADIO", value: 78 },
          { label: "OUTDOOR", value: 85 },
          { label: "INTERNET", value: 96 },
        ],
      },
      ring: { value: "EVERY", label: "AD TRACKED FOR ANALYTICS", isText: true },
      rows: [
        {
          name: "Unilever ME: Q3 Campaign",
          meta: "Billed: AED 375K · Budget: AED 380K",
          status: "done",
          value: "98.7%",
        },
        {
          name: "du Telecom: Ramadan Campaign",
          meta: "Billed: AED 515K · Budget: AED 520K",
          status: "done",
          value: "99.0%",
        },
        {
          name: "Emaar Properties: Launch Drive",
          meta: "Billed: AED 198K · Budget: AED 210K",
          status: "review",
          value: "94.3%",
        },
        {
          name: "DP World: Corporate Awareness",
          meta: "In progress · partial billing",
          status: "active",
          value: "62.1%",
        },
      ],
    },

    // -- panel index 7 - Digital Assets & General Features --
    {
      title: "MATERIALS & GENERAL FEATURES",
      subtitle:
        "Ad copies stored per schedule · client & supplier records · multi-market · multi-currency",
      chart: {
        label: "STORED MATERIALS BY TYPE",
        bars: [
          { label: "AD LAYOUTS", value: 100 },
          { label: "ARTWORK", value: 88 },
          { label: "VIDEO", value: 62 },
          { label: "AUDIO", value: 45 },
          { label: "DOCS", value: 91 },
          { label: "OTHER", value: 38 },
        ],
      },
      ring: { value: "∞", label: "BRANDS / CLIENT", isText: true },
      rows: [
        {
          name: "Unilever ME: Q3 layouts + artwork",
          meta: "Indexed to SCH-0841 · retrievable",
          status: "live",
          value: "24 files",
        },
        {
          name: "du Telecom: Ramadan TVC master",
          meta: "Indexed to SCH-0842 · MP4 + edits",
          status: "live",
          value: "8 files",
        },
        {
          name: "Dubai office: AED · Oct 2024",
          meta: "Multi-currency · no closing required",
          status: "active",
          value: "Current",
        },
        {
          name: "Riyadh office: SAR · Oct 2024",
          meta: "Multi-market · simultaneous access",
          status: "active",
          value: "Current",
        },
      ],
    },
  ],

  // -- JOBS - 6 steps, indices 0–5 --
  jobs: [
    // -- panel index 0 - Job File & Brief Management --
    {
      title: "JOB FILE & BRIEF MANAGEMENT",
      subtitle:
        "Unique job number created instantly, shared across all departments in real time",
      pipeline: {
        steps: [
          { label: "BRIEF IN", done: true },
          { label: "JOB OPENED", done: true },
          { label: "ASSIGNED", done: true },
          { label: "IN PROGRESS", done: false },
        ],
      },
      ring: { value: "∞", label: "CONCURRENT JOBS", isText: true },
      rows: [
        {
          name: "JOB-2401 · Lorem Ipsum Brand",
          meta: "TVC 30sec + print · brief in 09:12",
          status: "active",
          value: "Est. AED 85K",
        },
        {
          name: "JOB-2402 · Dolor Sit Corp",
          meta: "Outdoor 6-sheet · brief in 09:44",
          status: "active",
          value: "Est. AED 22K",
        },
        {
          name: "JOB-2403 · Amet Consulting",
          meta: "Social media campaign · draft brief",
          status: "draft",
          value: "Est. TBD",
        },
        {
          name: "JOB-2399 · Consectetur Ltd",
          meta: "Annual report design · in production",
          status: "active",
          value: "AED 38K",
        },
      ],
    },

    // -- panel index 1 - Estimates & Quotations --
    {
      title: "ESTIMATES & QUOTATIONS",
      subtitle:
        "Draft → issued → approved lifecycle, version-controlled and client-ready",
      chart: {
        label: "ESTIMATES BY STATUS THIS MONTH",
        bars: [
          { label: "DRAFT", value: 45 },
          { label: "ISSUED", value: 88 },
          { label: "APPROVED", value: 100 },
          { label: "DELIVERED", value: 62 },
          { label: "INVOICED", value: 38 },
        ],
      },
      ring: { value: "AUTO", label: "VERSION ON AMENDMENT", isText: true },
      rows: [
        {
          name: "EST-0881 · Lorem Ipsum TVC",
          meta: "v3 · sent to client 10:15 · awaiting",
          status: "review",
          value: "AED 85,200",
        },
        {
          name: "EST-0882 · Dolor Sit Outdoor",
          meta: "v1 · approved by client 11:00",
          status: "approved",
          value: "AED 22,500",
        },
        {
          name: "EST-0883 · Amet Annual Report",
          meta: "v2 · revised per client feedback",
          status: "revision",
          value: "AED 38,000",
        },
        {
          name: "EST-0879 · Adipiscing Digital",
          meta: "v1 · approved · PO being raised",
          status: "approved",
          value: "AED 14,800",
        },
      ],
    },

    // -- panel index 2 - Purchase Orders --
    {
      title: "PURCHASE ORDERS",
      subtitle:
        "Raised per job · converted to purchase invoices · costs accrued as WIP",
      pipeline: {
        steps: [
          { label: "PURCHASE REQ", done: true },
          { label: "PO RAISED", done: true },
          { label: "PURCHASE INV", done: true },
          { label: "COST ACCRUED", done: false },
        ],
      },
      ring: { value: 0, label: "DUPLICATE ENTRIES", isText: true },
      rows: [
        {
          name: "PO-5501 · Studio Lorem · TVC prod.",
          meta: "Raised on JOB-2401 · v2",
          status: "sent",
          value: "AED 52,000",
        },
        {
          name: "PO-5502 · Print Dolor · 6-sheet",
          meta: "Raised on JOB-2402 · v1",
          status: "sent",
          value: "AED 18,000",
        },
        {
          name: "PO-5503 · Design Amet · layout",
          meta: "Raised on JOB-2403 · draft",
          status: "pending",
          value: "AED 24,000",
        },
        {
          name: "PO-5498 · Photo Elit · shoot",
          meta: "Acknowledged · shoot confirmed",
          status: "confirmed",
          value: "AED 9,500",
        },
      ],
    },

    // -- panel index 3 - Creative Workflow --
    {
      title: "CREATIVE WORKFLOW TRACKING",
      subtitle:
        "Task allocation via My Jobs, with email alerts on allocation and status change",
      chart: {
        label: "TASKS BY STATUS THIS WEEK",
        bars: [
          { label: "ALLOCATED", value: 55 },
          { label: "STARTED", value: 80 },
          { label: "COMPLETED", value: 100 },
          { label: "SUSPENDED", value: 24 },
          { label: "CANCELLED", value: 10 },
        ],
      },
      ring: { value: "LIVE", label: "WORKFLOW STATUS", isText: true },
      rows: [
        {
          name: "JOB-2401 · TVC Concept",
          meta: "Allocated to creative · alert emailed",
          status: "active",
          value: "Started",
        },
        {
          name: "JOB-2402 · Outdoor Artwork",
          meta: "Status changed · alert emailed to AE",
          status: "done",
          value: "Completed",
        },
        {
          name: "JOB-2399 · Annual Report layout",
          meta: "Suspended pending client input",
          status: "paused",
          value: "Suspended",
        },
        {
          name: "JOB-2398 · Social Media Set",
          meta: "Delivered · client approved",
          status: "done",
          value: "Closed",
        },
      ],
    },

    // -- panel index 4 - Supplier Invoice Matching --
    {
      title: "TIMESHEETS",
      subtitle: "Timer or manual entry · autosave · analysis by job and person",
      pipeline: {
        steps: [
          { label: "HOURS LOGGED", done: true },
          { label: "AUTOSAVED", done: true },
          { label: "ALLOCATED TO JOB", done: true },
          { label: "ANALYSED", done: false },
        ],
      },
      ring: { value: "ALL", label: "HOURS ON THE RECORD", isText: true },
      rows: [
        {
          name: "J. Smith · JOB-2401 · TVC",
          meta: "Timer entry · 6.5 hrs · autosaved",
          status: "active",
          value: "6.5 hrs",
        },
        {
          name: "A. Carter · JOB-2402 · Artwork",
          meta: "Manual entry · full day allocated",
          status: "done",
          value: "8.0 hrs",
        },
        {
          name: "Timesheet analysis · September",
          meta: "Hours by job and person · exported",
          status: "done",
          value: "Report",
        },
        {
          name: "S. Wilson · JOB-2399 · Layout",
          meta: "Week incomplete · pending entries",
          status: "pending",
          value: "18 hrs",
        },
      ],
    },

    // -- panel index 5 - Client Billing & Profitability --
    {
      title: "CLIENT BILLING & PROFITABILITY",
      subtitle:
        "Invoices from approved estimates · billing, costing and margin analysis per job",
      chart: {
        label: "JOB PROFITABILITY THIS MONTH (MARGIN %)",
        bars: [
          { label: "JOB-2398", value: 100 },
          { label: "JOB-2399", value: 84 },
          { label: "JOB-2400", value: 72 },
          { label: "JOB-2401", value: 58 },
          { label: "JOB-2402", value: 91 },
        ],
      },
      ring: { value: 0, label: "MANUAL BILLING ENTRIES", isText: true },
      rows: [
        {
          name: "CINV-1201 · Lorem Ipsum Brand",
          meta: "From approved estimate · issued 14:00",
          status: "sent",
          value: "AED 92,000",
        },
        {
          name: "CINV-1202 · Dolor Sit Corp",
          meta: "From approved estimate · margin 38%",
          status: "sent",
          value: "AED 26,000",
        },
        {
          name: "CINV-1203 · Amet Consulting",
          meta: "In production · partial billing avail.",
          status: "pending",
          value: "AED 38,000",
        },
        {
          name: "CINV-1199 · Consectetur Ltd",
          meta: "Paid · reconciled · job closed",
          status: "done",
          value: "AED 45,000",
        },
      ],
    },
  ],

  // -- FINANCE - 6 steps, indices 0–5 --
  finance: [
    // -- panel index 0 - Auto Journal Posting --
    {
      title: "AUTOMATIC JOURNAL POSTING",
      subtitle:
        "All billing and cost journals posted from operations, with zero manual re-entry",
      pipeline: {
        steps: [
          { label: "INVOICE RAISED", done: true },
          { label: "JOURNAL GEN.", done: true },
          { label: "LEDGER POSTED", done: true },
          { label: "RECONCILED", done: false },
        ],
      },
      ring: { value: 0, label: "DUPLICATE ENTRIES", isText: true },
      rows: [
        {
          name: "JNL-8801 · Media billing · Sep",
          meta: "Auto from INV-0841 · posted 09:06",
          status: "posted",
          value: "AED 380K",
        },
        {
          name: "JNL-8802 · Media billing · Sep",
          meta: "Auto from INV-0842 · posted 09:06",
          status: "posted",
          value: "AED 520K",
        },
        {
          name: "JNL-8803 · Job billing · CINV-1201",
          meta: "Auto from job costs · posted 14:01",
          status: "posted",
          value: "AED 92K",
        },
        {
          name: "JNL-8804 · AP accrual · MBC Sep",
          meta: "Supplier cost accrual · auto-posted",
          status: "accrued",
          value: "AED 115K",
        },
      ],
    },

    // -- panel index 1 - Accounts Payable --
    {
      title: "ACCOUNTS PAYABLE",
      subtitle:
        "Full AP cycle: 3-way match · approval workflow · auto media cost accruals",
      chart: {
        label: "SUPPLIER INVOICES BY STATUS THIS MONTH",
        bars: [
          { label: "RECEIVED", value: 100 },
          { label: "MATCHED", value: 91 },
          { label: "APPROVED", value: 84 },
          { label: "SCHEDULED", value: 72 },
          { label: "PAID", value: 65 },
        ],
      },
      ring: { value: "AUTO", label: "ACCRUALS AT MONTH-END", isText: true },
      rows: [
        {
          name: "MBC Group · SINV-3301 · Oct",
          meta: "Matched · approved · payment scheduled",
          status: "approved",
          value: "AED 115K",
        },
        {
          name: "Gulf News · SINV-3302 · Sep",
          meta: "Matched · payment processed 05 Oct",
          status: "done",
          value: "AED 68K",
        },
        {
          name: "Studio Lorem · SINV-3303 · TVC",
          meta: "VARIANCE flagged · pending resolution",
          status: "alert",
          value: "AED 52K",
        },
        {
          name: "Accrual · Choueiri Oct sites",
          meta: "Auto-accrual · not yet invoiced",
          status: "accrued",
          value: "AED 48K",
        },
      ],
    },

    // -- panel index 2 - Accounts Receivable --
    {
      title: "ACCOUNTS RECEIVABLE",
      subtitle:
        "Live client ageing · auto statements · overdue reminders emailed automatically",
      chart: {
        label: "CLIENT OUTSTANDING BY AGEING BUCKET (AED K)",
        bars: [
          { label: "CURRENT", value: 100 },
          { label: "30 DAYS", value: 72 },
          { label: "60 DAYS", value: 44 },
          { label: "90 DAYS", value: 21 },
          { label: "90+ DAYS", value: 9 },
        ],
      },
      ring: { value: "30/60/90", label: "AGEING LIVE", isText: true },
      rows: [
        {
          name: "Unilever ME · INV-0841 · Q3",
          meta: "Due 30 Sep · 5 days overdue · reminder sent",
          status: "alert",
          value: "AED 380K",
        },
        {
          name: "du Telecom · INV-0842 · Ramadan",
          meta: "Due 15 Oct · current · statement sent",
          status: "active",
          value: "AED 520K",
        },
        {
          name: "Emaar · INV-0843 · Launch",
          meta: "Due 01 Nov · current · within terms",
          status: "active",
          value: "AED 210K",
        },
        {
          name: "Lorem Ipsum Brand · CINV-1201",
          meta: "Paid 04 Oct · reconciled",
          status: "done",
          value: "AED 92K",
        },
      ],
    },

    // -- panel index 3 - Bank Reconciliation --
    {
      title: "BANK RECONCILIATION",
      subtitle:
        "Multi-account · multi-currency · automatic FX revaluation at period end",
      chart: {
        label: "BANK ACCOUNTS RECONCILIATION STATUS",
        bars: [
          { label: "AED MAIN", value: 100 },
          { label: "AED PETTY", value: 100 },
          { label: "USD ACCT", value: 88 },
          { label: "GBP ACCT", value: 95 },
          { label: "SAR ACCT", value: 82 },
        ],
      },
      ring: { value: "AUTO", label: "FX REVALUATION", isText: true },
      rows: [
        {
          name: "ENBD AED Main · Oct 2024",
          meta: "Reconciled · 312 transactions matched",
          status: "done",
          value: "AED 1.2M",
        },
        {
          name: "ENBD USD Acct · Oct 2024",
          meta: "3 unreconciled items · under review",
          status: "review",
          value: "USD 84K",
        },
        {
          name: "HSBC GBP Acct · Oct 2024",
          meta: "Reconciled · FX revaluation posted",
          status: "synced",
          value: "GBP 41K",
        },
        {
          name: "SAIB SAR · Riyadh · Oct 2024",
          meta: "In progress · multi-market",
          status: "active",
          value: "SAR 192K",
        },
      ],
    },

    // -- panel index 4 - General Ledger --
    {
      title: "GENERAL LEDGER",
      subtitle:
        "Open ledger · unlimited accounts and analysis codes · post into any period, no mandatory close",
      chart: {
        label: "JOURNAL ENTRIES POSTED BY ANALYSIS CODE THIS MONTH",
        bars: [
          { label: "MEDIA", value: 100 },
          { label: "JOBS", value: 84 },
          { label: "ADMIN", value: 55 },
          { label: "RIYADH", value: 72 },
          { label: "BEIRUT", value: 48 },
          { label: "OTHER", value: 30 },
        ],
      },
      ring: { value: "OPEN", label: "NO PERIOD-CLOSE LOCK", isText: true },
      rows: [
        {
          name: "Analysis: MEDIA-DXB",
          meta: "1,204 entries · Oct open · no lock",
          status: "active",
          value: "AED 1.8M",
        },
        {
          name: "Analysis: JOBS-DXB",
          meta: "388 entries · Sep + Oct open",
          status: "active",
          value: "AED 420K",
        },
        {
          name: "Analysis: ADMIN",
          meta: "92 entries · Oct · payroll + overheads",
          status: "active",
          value: "AED 185K",
        },
        {
          name: "Analysis: RIYADH",
          meta: "SAR ledger · simultaneous access",
          status: "active",
          value: "SAR 340K",
        },
      ],
    },

    // -- panel index 5 - Management Reporting --
    {
      title: "MANAGEMENT REPORTING",
      subtitle:
        "P&L · balance sheet · trial balance · consolidated statements across entities, with Excel export",
      chart: {
        label: "YEAR-TO-DATE REVENUE VS BUDGET BY MONTH (AED M)",
        bars: [
          { label: "JAN", value: 72 },
          { label: "FEB", value: 65 },
          { label: "MAR", value: 88 },
          { label: "APR", value: 91 },
          { label: "MAY", value: 78 },
          { label: "JUN", value: 84 },
          { label: "JUL", value: 70 },
          { label: "AUG", value: 60 },
          { label: "SEP", value: 100 },
        ],
      },
      ring: { value: "1-click", label: "EXPORT TO EXCEL", isText: true },
      rows: [
        {
          name: "P&L · Neosys Agency · Sep YTD",
          meta: "Revenue AED 8.2M · margin 34% · live",
          status: "live",
          value: "AED 8.2M",
        },
        {
          name: "Balance Sheet · Oct snapshot",
          meta: "Consolidated · all entities · current",
          status: "live",
          value: "Current",
        },
        {
          name: "Trial Balance · Sep month-end",
          meta: "Balanced · no manual adjustments",
          status: "done",
          value: "Balanced",
        },
        {
          name: "Consol. Report · DXB + RUH",
          meta: "Multi-entity · AED + SAR · exported",
          status: "synced",
          value: "Excel",
        },
      ],
    },
  ],
};
