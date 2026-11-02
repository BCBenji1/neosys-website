/**
 * heroGraph.js - single source of truth for the hero data-flow graph.
 *
 * Each node is ONE logical object: its graph position, its canvas label AND
 * its hover data-card live together. Move a node > its card moves with it.
 *
 *   cx / cy    fractional position across the hero (0–1)
 *   label      canvas label under the node ('\n' = line break)
 *   card       hover card content + placement relative to the node:
 *                offsetX / offsetY  nudge direction (1 / -1 / 0)
 *                offsetPx           nudge distance in px (default 14)
 *
 * Layout: the original full-hero spread (18 nodes).
 * ANCHOR_INDEX points at the INVOICE node - the wisps are anchored there
 * and every data packet converges into it (single-destination flow).
 *
 * This is a plain DATA MODULE - no React here, just exported constants. It's the
 * "model" half of the hero: NodeCanvas.jsx `import`s these exports and does all
 * the drawing/animation. Keeping data separate from the canvas code means you can
 * re-position the whole graph by editing numbers here without touching render logic.
 */

// `export const` makes this array importable elsewhere (`import { HERO_NODES }`).
// It's an array of node objects; a node's INDEX in this array is its identity -
// ANCHOR_INDEX, FEED_START and every [a, b] pair in HERO_EDGES refer to nodes by
// that index, so the order below is significant (don't reorder without care).
export const HERO_NODES = [
  {
    label: "MEDIA\nSCHED",
    cx: 0.29,
    cy: 0.32,
    card: {
      title: "MEDIA SCHEDULE",
      body: "Q2 Dubai TV · 14 Slots",
      strong: "AED 184,000",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 16,
    },
  },
  {
    label: "CAMPAIGN",
    cx: 0.245,
    cy: 0.615,
    card: {
      title: "CAMPAIGN",
      body: "Summer Launch · Active",
      strong: "JWT MENA",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 16,
    },
  },
  {
    label: "AD SPOT",
    cx: 0.31,
    cy: 0.46,
    card: {
      title: "AD SPOT",
      body: "MBC Prime · 30sec",
      strong: "Booking #4471",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  {
    label: "ESTIMATE",
    cx: 0.36,
    cy: 0.1,
    card: {
      title: "ESTIMATE",
      body: "EST-2024-0341 · Approved",
      strong: "Saatchi & Saatchi",
      offsetX: 1,
      offsetY: 1,
      offsetPx: 14,
    },
  },
  {
    label: "BOOKING",
    cx: 0.62,
    cy: 0.72,
    card: {
      title: "BOOKING",
      body: "OSN · Digital Banner",
      strong: "Apr 15 to May 30",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  {
    label: "MEDIA BUY",
    cx: 0.74,
    cy: 0.14,
    card: {
      title: "MEDIA BUY",
      body: "Google GCC Display",
      strong: "$28,000 Budget",
      offsetX: 1,
      offsetY: 1,
      offsetPx: 14,
    },
  },
  {
    label: "JOB ORDER",
    cx: 0.56,
    cy: 0.4,
    card: {
      title: "JOB ORDER",
      body: "JO-7821 · Print DXB",
      strong: "In Production",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  {
    label: "AD SPOT",
    cx: 0.63,
    cy: 0.55,
    card: {
      title: "AD SPOT",
      body: "Radio FM Dubai · 15sec",
      strong: "AED 3,200 / spot",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  // -- INVOICE - the anchor node; every packet converges here --
  {
    label: "INVOICE",
    cx: 0.745,
    cy: 0.82,
    card: {
      title: "INVOICE",
      body: "INV-2024-0892",
      strong: "$42,500 · Pending",
      offsetX: -1,
      offsetY: -1,
      offsetPx: 16,
    },
  },
  {
    label: "SUPPLIER",
    cx: 0.88,
    cy: 0.28,
    card: {
      title: "SUPPLIER INV",
      body: "Production House",
      strong: "$7,400 · Due Apr 30",
      offsetX: -1,
      offsetY: 0,
      offsetPx: 16,
    },
  },
  {
    label: "MEDIA\nPLAN",
    cx: 0.074,
    cy: 0.18,
    card: {
      title: "MEDIA PLAN",
      body: "KSA Q3 · 8 Channels",
      strong: "SAR 620,000",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  {
    label: "PO",
    cx: 0.42,
    cy: 0.54,
    card: {
      title: "PURCHASE ORDER",
      body: "PO-2024-1182 · Open",
      strong: "Leo Burnett UAE",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  {
    label: "TIMESHEET",
    cx: 0.67,
    cy: 0.08,
    card: {
      title: "TIMESHEET",
      body: "Creative Dept · Apr",
      strong: "248 hrs logged",
      offsetX: 1,
      offsetY: 1,
      offsetPx: 14,
    },
  },
  {
    label: "CAMPAIGN",
    cx: 0.92,
    cy: 0.67,
    card: {
      title: "CAMPAIGN",
      body: "Ramadan Burst · TV",
      strong: "AED 1.2M · Running",
      offsetX: -1,
      offsetY: 0,
      offsetPx: 16,
    },
  },
  {
    label: "SUPPLIER\nINV",
    cx: 0.51,
    cy: 0.88,
    card: {
      title: "SUPPLIER INV",
      body: "Gulf Media Print · Apr",
      strong: "AED 18,900 · Due May 15",
      offsetX: -1,
      offsetY: 1,
      offsetPx: 16,
    },
  },
  {
    label: "OOH",
    cx: 0.79,
    cy: 0.4,
    card: {
      title: "OOH BOOKING",
      body: "Sheikh Zayed Rd · 6 panels",
      strong: "AED 54,000",
      offsetX: -1,
      offsetY: 0,
      offsetPx: 16,
    },
  },
  {
    label: "CLIENT\nINV",
    cx: 0.51,
    cy: 0.21,
    card: {
      title: "CLIENT INV",
      body: "INV-2024-1047 · Sent",
      strong: "$96,200 · Net 30",
      offsetX: 1,
      offsetY: 0,
      offsetPx: 14,
    },
  },
  {
    label: "DIGITAL",
    cx: 0.36,
    cy: 0.76,
    card: {
      title: "DIGITAL",
      body: "Meta GCC · Q2 Campaign",
      strong: "$35K Budget",
      offsetX: 1,
      offsetY: -1,
      offsetPx: 14,
    },
  },
  // -- Feed nodes (18–29) - sit just beyond the hero edges so their veins --
  // enter from off-screen at irregular positions (right angles only).
  // Entry shape is set by EDGE ORDER (vertical leg is drawn at the FIRST
  // node's cx): feed-first = drop from the top then elbow sideways;
  // target-first = run in from a side edge at the feed's cy then elbow.
  // All feeds enter from the TOP, LEFT and RIGHT only (no bottom feed).
  // No label, no card: invisible glyphs off-canvas, no hover interaction.
  { label: "", cx: -0.03, cy: 0.1 }, // 18 > 16 CLIENT INV    (left, crosses to centre)
  { label: "", cx: -0.03, cy: 0.4 }, // 19 > 11 PO            (left, inner)
  { label: "", cx: -0.03, cy: 0.65 }, // 20 > 1  CAMPAIGN      (left, straight)
  { label: "", cx: -0.03, cy: 0.86 }, // 21 > 17 DIGITAL       (left, low)
  { label: "", cx: 0.14, cy: -0.03 }, // 22 > 10 MEDIA PLAN    (top, drops then jogs)
  { label: "", cx: 0.36, cy: -0.03 }, // 23 > 3  ESTIMATE      (top, straight)
  { label: "", cx: 0.47, cy: -0.03 }, // 24 > 6  JOB ORDER     (top, deep into centre)
  { label: "", cx: 0.83, cy: -0.03 }, // 25 > 15 OOH           (top, deep right)
  { label: "", cx: 1.03, cy: 0.1 }, // 26 > 5  MEDIA BUY     (right, high)
  { label: "", cx: 1.03, cy: 0.35 }, // 27 > 9  SUPPLIER      (right)
  { label: "", cx: 1.03, cy: 0.48 }, // 28 > 7  AD SPOT       (right, crosses to inner)
  { label: "", cx: 1.03, cy: 0.67 }, // 29 > 13 CAMPAIGN      (right, straight)
  // -- Helper nodes (30+) - NOT feeds and NOT drawn (NodeCanvas skips any node
  // at/after FEED_START). They only exist to shape veins. Packets never spawn
  // on their edges.
  //
  // Drain node (30) - off-screen BELOW the INVOICE node. Every packet that
  // reaches INVOICE flows straight DOWN this vein and off the canvas bottom
  // (clipped = disappears into the stats section, no fade). Aligned to
  // INVOICE's cx so the vein is a clean vertical line.
  { label: "", cx: 0.745, cy: 1.12 }, // 30 ← 8  INVOICE       (drain, straight down)
  // Routing waypoint (31) - on-screen but invisible; bends the SUPPLIER INV >
  // INVOICE vein into a Z so it reads as right>up>right instead of running
  // straight up into INVOICE (which looked collinear with the drain below it).
  // Sits at INVOICE's height, partway between SUPPLIER INV and INVOICE.
  { label: "", cx: 0.6875, cy: 0.82 }, //  31  SUPPLIER INV ↔ INVOICE bend (cx = how far LEFT of INVOICE's 0.745 the Z bends)
];

/** The INVOICE node - anchor node and the single packet destination. */
export const ANCHOR_INDEX = 8;

/** First feed-node index - nodes from here on are the off-screen feeds,
 *  and every packet is born on one of their veins. */
export const FEED_START = 18;

/** The off-screen DRAIN node below INVOICE. Packets that converge on the
 *  anchor are routed down the [ANCHOR_INDEX, EXIT_INDEX] vein and off the canvas
 *  bottom, then respawn. It is NOT a feed - packets never spawn on its vein. */
export const EXIT_INDEX = 30;

/** Original edge lattice (duplicate [0,3] removed).
 *  Each entry is a two-element array `[a, b]` = a line/vein connecting the node at
 *  index `a` to the node at index `b` in HERO_NODES. NodeCanvas draws a vein for
 *  every pair. For the off-screen feed veins the ORDER of the pair matters: it
 *  decides the elbow shape (the vertical leg is drawn at the FIRST node's cx -
 *  see the per-node comments above). Grouped only by comment for readability;
 *  the grouping has no runtime meaning - it's one flat list of edges. */
export const HERO_EDGES = [
  // left cluster
  [0, 2],
  [0, 3],
  [0, 10],
  [2, 10],
  [2, 1],
  [2, 17],
  [10, 1],
  [10, 11],
  [1, 17],
  [1, 11],
  [1, 14],
  [17, 14],
  // top span
  [3, 16],
  [3, 5],
  [3, 12],
  [16, 5],
  [16, 6],
  [16, 11],
  [12, 5],
  [12, 9],
  [5, 9],
  [5, 6],
  [5, 15],
  // centre
  [6, 11],
  [6, 7],
  [6, 15],
  [6, 8],
  [11, 8],
  [11, 4],
  // right cluster
  [9, 15],
  [9, 7],
  [9, 13],
  [7, 15],
  [7, 13],
  [7, 4],
  [15, 4],
  [13, 4],
  // bottom links toward the anchor node
  [4, 8],
  [4, 14],
  // SUPPLIER INV (14) > INVOICE (8) as a Z via waypoint 31: the [31,14] elbow
  // runs right-then-up (waypoint 2nd > horizontal leg first), then [31,8] runs
  // straight right into INVOICE. Replaces the old direct [8,14] vein.
  [31, 14],
  [31, 8],
  // cross links for density
  [0, 5],
  [2, 11],
  [10, 16],
  [3, 9],
  [6, 4],
  [7, 8],
  [13, 8],
  // off-screen feed veins - order picks the elbow shape (see node comments)
  [16, 18],
  [11, 19],
  [20, 1],
  [17, 21], // left edge
  [22, 10],
  [23, 3],
  [24, 6],
  [25, 15], // top edge
  [5, 26],
  [9, 27],
  [7, 28],
  [29, 13], // right edge
  // drain vein - INVOICE flows straight down into node 30 (off-screen, clipped)
  [8, 30],
];
