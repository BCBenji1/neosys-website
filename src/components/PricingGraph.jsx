import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import styles from './Pricing.module.css'

/**
 * PricingGraph - a faint neural-vein circuit behind each pricing card, styled
 * after GPU-die / fiber-optic interconnect illustrations: orthogonal traces
 * that run straight, ease through a rounded 90° bend, then run straight again,
 * with data particles flowing along them. Some veins and nodes deliberately sit
 * at the card edges and run off-canvas, so each card reads as a cropped window
 * onto one larger network rather than a self-contained graphic "slapped on".
 *
 * Density climbs Starter > Professional > Enterprise so the pricier plans read
 * as a richer, busier ecosystem. Particle totals stay roughly proportional to
 * each tier's line count (veins + edge feeds), with per-line density creeping
 * up so pricier tiers feel disproportionately alive:
 *
 *   starter      4 nodes ·  3 veins ·  3 edge-feeds ·  2 particles (1 vein + 1 edge-born)
 *   pro          8 nodes ·  7 veins ·  5 edge-feeds ·  5 particles (2 vein + 3 edge-born)
 *   enterprise  15 nodes · 19 veins · 11 edge-feeds · 15 particles (6 vein + 9 edge-born)
 *
 * Edge-born particles mirror the hero graph: each spawns at the card boundary,
 * rides an edge feed in, then continues 1–2 hops along connected veins.
 *
 * Brightness model (see Pricing.module.css): the master .cardGraph opacity is
 * CONSTANT - hovering the card does nothing. Every vein/node holds a faint
 * resting opacity, and the cursor-proximity pass below lifts ONLY the elements
 * near the pointer. So the graph looks identical at rest hovered or not; the
 * only thing that brightens is whatever the cursor is actually close to.
 */

// viewBox 300 × 380. Nodes share x/y with neighbours so every vein resolves to
// a clean vertical>horizontal bend. `edges` are veins that run out to a boundary
// point (off the visible card), giving the "coming from the edge" feel. Each edge
// is `[from, to]` where `from` is a node index OR a free `[x, y]` point (for a
// standalone trace) and `to` is the boundary point. Edge nodes sit near x 52 / 248
// (the card's visible left/right after the SVG's `slice` crop) so veins trail off.
//
// `edgeRoutes` are the paths edge-born particles ride: raw point sequences
// starting at a boundary point, entering along an edge feed, then continuing
// 1–2 hops along drawn veins. CONSTRAINT: bent hops must be listed in the same
// direction the vein is drawn (links go vertical-first from their `a` end), or
// the dot would cut the corner on the wrong side; straight hops can run either way.
const TIERS = {
  // Sparse fragment - a single trace threading the card, fed from three edges.
  starter: {
    nodes: [[52, 120], [150, 120], [150, 250], [250, 250]],
    links: [[0, 1], [1, 2], [2, 3]],
    edges: [[0, [0, 120]], [3, [300, 250]], [2, [150, 380]]],
    routes: [[1, 2]],
    edgeRoutes: [
      [[0, 120], [52, 120], [150, 120], [150, 250]],
    ],
  },
  // Fuller - a 3-column fragment with branches and five edge feeds.
  pro: {
    nodes: [
      [60, 70], [150, 70], [240, 150],
      [60, 150], [150, 240], [240, 240],
      [60, 320], [150, 320],
    ],
    links: [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5], [4, 7], [3, 6]],
    edges: [
      [1, [150, 0]], [2, [300, 150]], [3, [0, 150]],
      [6, [60, 380]], [7, [150, 380]],
    ],
    routes: [[0, 3], [4, 5]],
    edgeRoutes: [
      [[150, 0], [150, 70], [240, 150]],
      [[0, 150], [60, 150], [150, 240]],
      [[60, 380], [60, 320], [60, 150]],
    ],
  },
  // Densest - a 4-column mesh reaching every edge; the complete network. The
  // right column (x 248) is fully populated so the card's right flank reads as
  // the busiest part of the whole graph.
  enterprise: {
    nodes: [
      [52, 56], [116, 56], [180, 56],
      [248, 130], [52, 130], [116, 130],
      [180, 205], [52, 205],
      [116, 280], [180, 280], [248, 280],
      [116, 345], [180, 345],
      [248, 205], [248, 345],
    ],
    links: [
      [0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [4, 5],
      [5, 6], [4, 7], [7, 8], [6, 9], [8, 9], [9, 10],
      [8, 11], [9, 12],
      [3, 13], [6, 13], [13, 10], [10, 14], [12, 14],
    ],
    edges: [
      [1, [116, 0]], [2, [180, 0]], [4, [0, 130]], [7, [0, 205]],
      // Right-edge feeds - one per right-column node, so the right flank reads
      // as the network's trunk. Node 2's dead-straight trace at y 56 meets its
      // node dead-on (same y), T-junctioning cleanly with its vertical feed.
      [2, [300, 56]], [3, [300, 130]], [13, [300, 205]],
      [10, [300, 280]], [14, [300, 345]],
      [11, [116, 380]], [12, [180, 380]],
    ],
    routes: [[0, 4], [4, 5], [6, 9], [8, 9], [6, 13], [9, 10]],
    edgeRoutes: [
      [[116, 0], [116, 56], [52, 56], [52, 130]],
      [[180, 0], [180, 56], [116, 56], [116, 130]],
      [[0, 130], [52, 130], [116, 130], [180, 205]],
      [[0, 205], [52, 205], [116, 280]],
      // Rides node 2's trace in from the right edge, then curls back out
      // through the bend toward node 3.
      [[300, 56], [180, 56], [248, 130]],
      [[300, 205], [248, 205], [180, 205], [180, 280]],
      // Long artery climbing the whole right column.
      [[300, 345], [248, 345], [248, 280], [248, 205], [248, 130]],
      [[116, 380], [116, 345], [116, 280]],
      [[300, 280], [248, 280], [180, 280], [116, 280]],
    ],
  },
}

// Vertical leg, rounded quarter-circle bend, then horizontal leg - the "straight,
// curve, straight" routing of a chip trace. Straight run when the two points
// already share an axis (as every edge feed does). veinSegment emits the path
// without its `M` so segments can chain into one continuous route.
function veinSegment([ax, ay], [bx, by], r = 16) {
  if (ax === bx || ay === by) return `L ${bx} ${by}`
  const vSign = by > ay ? 1 : -1
  const hSign = bx > ax ? 1 : -1
  const rr = Math.min(r, Math.abs(by - ay), Math.abs(bx - ax))
  const yBend = (by - vSign * rr).toFixed(2)
  const xBend = (ax + hSign * rr).toFixed(2)
  return `V ${yBend} Q ${ax} ${by} ${xBend} ${by} H ${bx}`
}

function veinPath(a, b, r = 16) {
  return `M ${a[0]} ${a[1]} ${veinSegment(a, b, r)}`
}

// Chain an edgeRoute's points into one continuous animateMotion path.
function routePath(pts, r = 16) {
  return `M ${pts[0][0]} ${pts[0][1]} ` +
    pts.slice(1).map((p, i) => veinSegment(pts[i], p, r)).join(' ')
}

// Manhattan length of a route, so every edge-born dot travels at the same
// speed regardless of how deep its route runs.
function routeLength(pts) {
  let len = 0
  for (let i = 1; i < pts.length; i++) {
    len += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1])
  }
  return len
}

// Deterministic tiny per-node drift (px) so movement stays faint but varied.
function drift(i) {
  const a = i * 2.399963 // golden-angle-ish spread
  return {
    dx: (Math.cos(a) * 2.6).toFixed(2),
    dy: (Math.sin(a * 1.3) * 2.6).toFixed(2),
    dur: (8 + (i % 5) * 1.4).toFixed(1),
    begin: ((i % 6) * 0.6).toFixed(1),
  }
}

// Resting per-element opacities (multiplied by the constant .cardGraph master).
// Kept low so the at-rest graph matches its previous faintness; the proximity
// pass lifts these toward 1 only near the cursor.
const REST_NODE = 0.30
const REST_VEIN = 0.25

// Prop `tier` is a string ('starter'|'pro'|'enterprise') telling this component
// how dense a graph to draw. This is a SVG-based component: instead of a canvas
// pixel loop, it renders SVG elements and animates them with SMIL (<animate>,
// <animateMotion>) - native browser SVG animation declared right in the markup.
export default function PricingGraph({ tier }) {
  // Pick this tier's config, defaulting to starter if an unknown tier arrives.
  const cfg = TIERS[tier] ?? TIERS.starter
  // `animate` is true unless the user prefers reduced motion. We gate all the SMIL
  // animations and the mouse listener on this.
  const animate = !usePrefersReducedMotion()

  // A ref to the <svg> (for pausing animations / coordinate math), plus three
  // refs that each hold an ARRAY of elements. WHY arrays-in-a-ref: we render many
  // nodes/lines/edges via .map() and need to imperatively tweak each one's opacity
  // in the mouse handler without re-rendering. We collect them via "ref callbacks"
  // in the JSX below (ref={(el) => (nodeRefs.current[i] = el)}).
  const svgRef = useRef(null)
  const nodeRefs = useRef([])
  const lineRefs = useRef([])
  const edgeRefs = useRef([])

  // Pause the SMIL clock (drift + particles) while the card is off-screen.
  // svg.pauseAnimations()/unpauseAnimations() are built-in SVG methods that freeze
  // and resume ALL SMIL animations in the document fragment at once.
  useEffect(() => {
    if (!animate) return
    const svg = svgRef.current
    if (!svg) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) svg.unpauseAnimations()
      else svg.pauseAnimations()
    }, { threshold: 0 })
    io.observe(svg)
    return () => io.disconnect()
  }, [animate]) // re-run only if animation is toggled on/off

  // -- Cursor-proximity glow --
  // Nodes brighten with cursor distance; their veins (and edge feeds) follow.
  // Far elements stay at their faint resting opacity, so merely being on the
  // card changes nothing - only proximity does. The listener lives on the card
  // (the SVG is pointer-events:none) and coords are mapped through the SVG's own
  // CTM so the viewBox `slice` scaling is handled correctly.
  useEffect(() => {
    if (!animate) return
    const svg = svgRef.current
    const host = svg?.parentElement
    if (!svg || !host) return

    const RADIUS = 120
    // raf: throttles updates to one per animation frame. px/py: last cursor pos in
    // SVG coordinates (-1 = cursor not over the card). These are closure vars, not
    // state - the mouse fires far too often to route through React re-renders.
    let raf = 0
    let px = -1, py = -1

    // apply(): recompute each element's opacity from cursor proximity, once per
    // frame. Runs imperatively (writes el.style.opacity) - this is a deliberate
    // ESCAPE HATCH from React's render cycle for high-frequency visual updates.
    const apply = () => {
      raf = 0
      // For each node, compute a 0..1 "lit" value: 1 right under the cursor, 0 at
      // or beyond RADIUS. Math.hypot(dx,dy) is the straight-line distance.
      const lit = cfg.nodes.map(([x, y]) => {
        if (px < 0) return 0
        const d = Math.hypot(px - x, py - y)
        return d < RADIUS ? Math.max(0, 1 - d / RADIUS) : 0
      })
      cfg.nodes.forEach((_, i) => {
        const el = nodeRefs.current[i]
        if (el) el.style.opacity = (REST_NODE + lit[i] * (1 - REST_NODE)).toFixed(3)
      })
      cfg.links.forEach(([a, b], i) => {
        const el = lineRefs.current[i]
        if (el) el.style.opacity = (REST_VEIN + Math.max(lit[a], lit[b]) * (1 - REST_VEIN)).toFixed(3)
      })
      cfg.edges.forEach(([from], i) => {
        const el = edgeRefs.current[i]
        if (!el) return
        // Node-anchored edge glows with its node; a free-point edge glows by its
        // own start-point proximity.
        let litVal
        if (typeof from === 'number') litVal = lit[from]
        else {
          const [sx, sy] = from
          const d = Math.hypot(px - sx, py - sy)
          litVal = px < 0 || d >= RADIUS ? 0 : Math.max(0, 1 - d / RADIUS)
        }
        el.style.opacity = (REST_VEIN + litVal * (1 - REST_VEIN)).toFixed(3)
      })
    }

    const onMove = (e) => {
      // Convert the mouse's SCREEN coordinates into the SVG's internal coordinate
      // system. getScreenCTM() is the SVG>screen matrix; inverting it maps back.
      // This correctly accounts for the viewBox scaling/`slice` crop.
      const ctm = svg.getScreenCTM()
      if (!ctm) return
      const pt = svg.createSVGPoint()
      pt.x = e.clientX
      pt.y = e.clientY
      const p = pt.matrixTransform(ctm.inverse())
      px = p.x
      py = p.y
      // Schedule an apply() on the next frame, but only if one isn't already
      // queued (`if (!raf)`) - this coalesces bursts of mousemove into one update
      // per frame.
      if (!raf) raf = requestAnimationFrame(apply)
    }
    const onLeave = () => {
      px = -1
      py = -1
      if (!raf) raf = requestAnimationFrame(apply)
    }

    host.addEventListener('mousemove', onMove)
    host.addEventListener('mouseleave', onLeave)
    return () => {
      host.removeEventListener('mousemove', onMove)
      host.removeEventListener('mouseleave', onLeave)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [cfg, animate])

  return (
    <svg
      ref={svgRef}
      className={styles.cardGraph}
      viewBox="0 0 300 380"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {/* Edge feeds - veins running off the card boundary from a node or a free
          point. Drawn first so node glyphs sit on top of where they meet. */}
      {/* .map over the edges. Each destructures [from, pt] and index i. The
          `ref={(el) => (edgeRefs.current[i] = el)}` is a REF CALLBACK: React calls
          it with the DOM node when mounting, so we stash each path element into
          our edgeRefs array at index i - that's how the mouse handler can later
          reach element #i imperatively. */}
      {cfg.edges.map(([from, pt], i) => (
        <path
          key={`e${i}`}
          ref={(el) => (edgeRefs.current[i] = el)}
          d={veinPath(typeof from === 'number' ? cfg.nodes[from] : from, pt)}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinecap="round"
          strokeDasharray="4 7"
          style={{ opacity: REST_VEIN }}
        >
          {/* `animate && (...)`: only include this SMIL <animate> when animation
              is enabled; when false, nothing is rendered here (reduced motion >
              static dashes). The <animate> continuously shifts the dash offset,
              making the dashes appear to crawl along the vein. */}
          {animate && (
            <animate
              attributeName="stroke-dashoffset"
              from="0" to="-11"
              dur="1.1s"
              repeatCount="indefinite"
            />
          )}
        </path>
      ))}

      {/* Veins - dashed rounded traces between nodes, dashes flowing along the
          route like the hero graph's broken-up edges. */}
      {cfg.links.map((lk, i) => (
        <path
          key={`l${i}`}
          ref={(el) => (lineRefs.current[i] = el)}
          d={veinPath(cfg.nodes[lk[0]], cfg.nodes[lk[1]])}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="4 7"
          style={{ opacity: REST_VEIN }}
        >
          {animate && (
            <animate
              attributeName="stroke-dashoffset"
              from="0" to="-11"
              dur="1.1s"
              repeatCount="indefinite"
            />
          )}
        </path>
      ))}

      {/* Nodes - dashed outer ring + inner circle + centre dot (contact pad).
          Outer <g> drifts continuously; inner <g> is what the proximity pass
          fades. */}
      {/* Each node is a group <g>. The outer <g> gets a continuous drift wobble
          (animateTransform), and an inner <g> (captured into nodeRefs) is the one
          whose opacity the proximity pass adjusts. Separating them lets motion and
          brightness animate independently. */}
      {cfg.nodes.map(([x, y], i) => {
        const d = drift(i)
        return (
          <g key={`n${i}`}>
            {animate && (
              <animateTransform
                attributeName="transform"
                type="translate"
                values={`0 0; ${d.dx} ${d.dy}; 0 0`}
                dur={`${d.dur}s`}
                begin={`${d.begin}s`}
                repeatCount="indefinite"
                calcMode="spline"
                keyTimes="0;0.5;1"
                keySplines="0.4 0 0.6 1; 0.4 0 0.6 1"
              />
            )}
            <g ref={(el) => (nodeRefs.current[i] = el)} style={{ opacity: REST_NODE }}>
              <circle
                cx={x} cy={y} r="6"
                fill="none" stroke="currentColor"
                strokeWidth="0.6" strokeDasharray="1.5 3"
                opacity="0.5"
              />
              <circle cx={x} cy={y} r="3.1" fill="none" stroke="currentColor" strokeWidth="1" />
              <circle cx={x} cy={y} r="1.2" fill="currentColor" />
            </g>
          </g>
        )
      })}

      {/* Data particles flowing the rounded veins - faint, always moving */}
      {/* animate && cfg.routes.map(...): only render these when animating. Each is
          a <circle> that rides a path via <animateMotion> (SVG's "move along this
          path over time" animation). */}
      {animate && cfg.routes.map((rt, i) => (
        <circle key={`p${i}`} className={styles.graphParticle} r="2" fill="currentColor">
          <animateMotion
            dur={`${3.6 + i * 0.9}s`}
            begin={`${i * 0.7}s`}
            repeatCount="indefinite"
            path={veinPath(cfg.nodes[rt[0]], cfg.nodes[rt[1]])}
          />
        </circle>
      ))}

      {/* Edge-born particles - spawn at the card boundary, ride an edge feed
          in, then continue along drawn veins (constant ~55 px/s, staggered). */}
      {animate && cfg.edgeRoutes.map((pts, i) => (
        <circle key={`ep${i}`} className={styles.graphParticle} r="2" fill="currentColor">
          <animateMotion
            dur={`${(routeLength(pts) / 55).toFixed(1)}s`}
            begin={`${(i * 0.9).toFixed(1)}s`}
            repeatCount="indefinite"
            path={routePath(pts)}
          />
        </circle>
      ))}
    </svg>
  )
}
