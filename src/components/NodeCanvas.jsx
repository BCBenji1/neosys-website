import { useEffect, useRef } from 'react'
import { HERO_NODES, HERO_EDGES, ANCHOR_INDEX, FEED_START, EXIT_INDEX } from '../data/heroGraph'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

/**
 * NodeCanvas - the hero's data-flow graph.
 *
 * Every packet is born at the off-screen end of a feed vein, enters from
 * the canvas edge and travels DOWN the BFS gradient toward the anchor node
 * (ANCHOR_INDEX - the INVOICE node the wisps are anchored on), so all traffic
 * converges into ONE destination. When a packet arrives it respawns
 * off-screen on another feed vein and flows in again.
 *
 * The loop pauses off-screen (IntersectionObserver) and honours
 * prefers-reduced-motion (single static frame, no packets).
 */
// Props:
//   cursorRef        a REF (not state) holding the live cursor position, created
//                    in Hero and shared here. A ref is used because the cursor
//                    changes every mousemove - storing it in state would re-render
//                    constantly; a ref lets us READ the latest value inside the
//                    animation loop without triggering React re-renders.
//   onCentresUpdate  callback the parent passes down; we call it with the computed
//                    node pixel-positions so Hero can place hover cards over them.
export default function NodeCanvas({ cursorRef, onCentresUpdate }) {
  // useRef gives us a stable "box" whose .current we point at the real <canvas>
  // DOM node (via ref={canvasRef} on the JSX below). Refs persist across renders
  // and, unlike state, changing .current does NOT cause a re-render - exactly what
  // you want for a raw DOM element you'll draw on imperatively.
  const canvasRef = useRef(null)
  // Custom hook returning true when the OS "reduce motion" setting is on. We use it
  // to draw a single static frame instead of animating.
  const reduceMotion = usePrefersReducedMotion()

  // ALL the canvas setup + animation lives in ONE useEffect. useEffect runs AFTER
  // React has painted the DOM, which is the only point at which canvasRef.current
  // actually exists to grab a drawing context from. The dependency array at the
  // very bottom decides when this whole block tears down and re-runs.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return                       // guard: bail if the ref isn't wired yet
    const ctx = canvas.getContext('2d')       // 2D drawing context - our "pen"

    // -- Colours --
    // Canvas can't read CSS classes, so we mirror the tokens into plain JS vars.
    // The node fill is still read from the custom property (single source of
    // truth in globals.css); the ink is the dark theme's off-white.
    //
    // This used to be theme-aware: readTheme() also picked a light-theme ink
    // ('14,20,22') and a MutationObserver on <html data-theme> re-ran it so the
    // canvas recoloured live when the navbar toggle flipped. Light mode was
    // dropped on 2026-07-31, so the values are read once at effect setup.
    let nodeFill = 'rgba(10,11,11,0.92)'
    const inkRGB = '240,237,230'
    // How far from the cursor a node still lights up, in CSS px. This is the
    // single knob for "how visible are the hover highlights" - raise it and the
    // glow reaches further; see the `lit` calculation in drawFrame.
    const LIT_RADIUS = 230
    // How much louder the lit state gets. Lance picked "brighter" over "wider
    // reach" from the 2026-09-20 mocks: the response gets stronger without more
    // of the graph reacting at once, so the effect stays local to the cursor.
    // Clamped to 1 at the assignment below, so this only steepens the ramp.
    const LIT_BOOST = 1.45
    const fill = getComputedStyle(document.documentElement)
      .getPropertyValue('--neosys-color-graph-node-fill')
      .trim()
    if (fill) nodeFill = fill

    // -- Graph structure --
    // Build an ADJACENCY LIST: adj[i] = list of edges touching node i. This is the
    // classic graph representation that makes "which nodes connect to node i?" fast.
    // `Array.from({ length: N }, () => [])` makes N separate empty arrays (using a
    // literal `.fill([])` would share ONE array across all slots - a common bug).
    const N = HERO_NODES.length
    const adj = Array.from({ length: N }, () => [])
    // For each edge [a, b] (ei = its index), record it on BOTH endpoints since the
    // graph is undirected. Destructuring `([a, b], ei)` pulls the pair and index.
    HERO_EDGES.forEach(([a, b], ei) => {
      adj[a].push({ to: b, ei })
      adj[b].push({ to: a, ei })
    })

    // BREADTH-FIRST SEARCH from the anchor node: dist[i] = how many edges from node i
    // to the anchor. Packets use this as a downhill gradient - always stepping to a
    // lower-dist neighbour guarantees they converge on the anchor. Standard BFS: seed
    // the start at 0, then a FIFO queue visits nodes in rings of increasing distance.
    const dist = new Array(N).fill(Infinity)
    dist[ANCHOR_INDEX] = 0
    const queue = [ANCHOR_INDEX]
    while (queue.length) {
      const cur = queue.shift()                 // take the front of the queue
      for (const { to } of adj[cur]) {
        if (dist[to] === Infinity) {            // not visited yet
          dist[to] = dist[cur] + 1              // one step further than current
          queue.push(to)
        }
      }
    }

    // The DRAIN vein: the edge joining the anchor (INVOICE) to the off-screen
    // exit node. Packets that reach the anchor are routed down this vein and off
    // the canvas bottom before respawning - so we exclude it from feedEdges
    // (nothing ever SPAWNS on the drain) and reference it when routing arrivals.
    const exitEdgeIndex = HERO_EDGES.findIndex(
      ([a, b]) =>
        (a === ANCHOR_INDEX && b === EXIT_INDEX) ||
        (a === EXIT_INDEX && b === ANCHOR_INDEX)
    )

    // "Feed" nodes are the off-screen SPAWN points: indices [FEED_START,
    // EXIT_INDEX). Indices >= EXIT_INDEX (the drain node and the routing
    // waypoint) are off-screen/hidden HELPERS that only shape veins - packets
    // must never spawn on their edges, so they're excluded here.
    const isFeedNode = (i) => i >= FEED_START && i < EXIT_INDEX
    // Collect the indices of edges that touch a feed node. Packets are (re)born
    // on these so they visibly fly in from the canvas edge. `.forEach` with a
    // push is just building a filtered list.
    const feedEdges = []
    HERO_EDGES.forEach(([a, b], ei) => {
      if (isFeedNode(a) || isFeedNode(b)) feedEdges.push(ei)
    })

    // One packet (moving dot) per edge. Each is a plain object holding its speed,
    // which edge it's on, direction, and `t` = progress 0>1 along that edge.
    // `.map` over HERO_EDGES just gives us one packet per edge. respawnPacket
    // places it on a feed vein; the `head`/`t` maths staggers the opening state so
    // they don't all start in lockstep (some mid-flight, some still off-screen).
    //
    // Speed is deliberately in EDGE-FRACTION per frame (not pixels): every edge is
    // crossed in ~the same time regardless of length, so a dot visibly speeds up on
    // long veins and slows on the short stubs near the anchor. That per-node speed
    // change is wanted - it's the character of the flow. What we DON'T want is
    // bursty emission (several dots leaving a feed vein at once, then a gap): that's
    // handled separately by the steady-release emitter below (see `emitPacket`).
    const packets = HERO_EDGES.map(() => {
      const p = { speed: 0.0014 + Math.random() * 0.001 }
      respawnPacket(p)
      const head = Math.random() * 1.6 - 0.6
      p.t = p.dir === 1 ? head : 1 - head
      return p
    })

    // -- Steady-release emitter state --
    // When dots reach the anchor and drain off-screen they'd otherwise re-enter the
    // instant they drain - and because traffic funnels through the anchor, several
    // drain in the same moment and re-enter as a burst. To keep a CONSISTENT
    // release from the feed veins we instead:
    //   • cycle feed veins in round-robin (`emitCursor`) so each source emits its
    //     fair share rather than random veins clustering; and
    //   • enforce a minimum time gap between releases (`EMIT_GAP` ms via `nextSlot`)
    //     so a clump of simultaneous drains fans back out into an even stream.
    // feedOrder is a shuffled copy of feedEdges so the round-robin isn't a visually
    // obvious left-to-right sweep across the screen.
    const feedOrder = feedEdges.slice()
    for (let i = feedOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[feedOrder[i], feedOrder[j]] = [feedOrder[j], feedOrder[i]]
    }
    let emitCursor = 0
    let nextSlot = 0                            // ms timestamp of the next allowed release
    const EMIT_GAP = 420                        // min ms between two releases (tune for cadence)

    let lastTs = 0                              // timestamp of previous frame (for dt)

    // -- Layout --
    // `centres` = each node's ACTUAL pixel position (nodes store fractional 0–1
    // coords; we multiply by the canvas size). Recomputed on every resize.
    let centres = []

    function cacheCentres() {
      const r = canvas.getBoundingClientRect()   // live CSS size of the canvas
      const W = r.width, H = r.height
      centres = HERO_NODES.map((n) => ({
        cx: n.cx * W, cy: n.cy * H, fx: n.cx, fy: n.cy, lit: 0,  // lit = hover glow 0–1
      }))
      // `onCentresUpdate?.(centres)` - optional-chaining CALL: only invokes the
      // callback if the parent actually passed one. Hands the pixel positions up
      // so Hero can anchor its hover cards.
      onCentresUpdate?.(centres)
    }

    // Size the canvas backing store for the display's pixel density so drawing is
    // crisp on retina screens: the bitmap is width×devicePixelRatio, then we scale
    // the context by that ratio so our drawing code can keep using CSS pixels.
    // False until every drawing const/function below exists; the kick-off at the
    // bottom of this effect flips it. Guards resizeCanvas's reduced-motion redraw.
    let initialised = false
    function resizeCanvas() {
      const r = canvas.getBoundingClientRect()
      canvas.width = r.width * devicePixelRatio
      canvas.height = r.height * devicePixelRatio
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      cacheCentres()
      // Static builds need a manual redraw on resize - but not on the initial
      // sizing call, which runs before the drawing consts below are initialised
      // (drawing then would throw a TDZ ReferenceError and unmount the app).
      if (reduceMotion && initialised) drawFrame(0, 0)
    }

    resizeCanvas()
    // ResizeObserver re-runs resizeCanvas whenever the canvas element changes size
    // (responsive layout, window resize) - keeps the graph correctly scaled.
    const ro = new ResizeObserver(resizeCanvas)
    ro.observe(canvas)

    // -- Helpers --
    // lerp = Linear intERPolation: blend from a to b by fraction t (0>a, 1>b,
    // 0.5>midpoint). The fundamental building block for smooth motion.
    const lerp = (a, b, t) => a + (b - a) * t

    // Given an edge and progress t (0–1), return the packet's pixel position.
    // The veins are drawn as right-angle ELBOWS (vertical leg first, then
    // horizontal), so we split t at a "corner". cornerT is the fraction of the
    // journey spent on the vertical leg, proportioned by how much of the total
    // distance is vertical (dy) vs horizontal (dx). Before the corner we move
    // straight down/up at a fixed x; after it we move sideways at the final y.
    // Each `s` re-maps the sub-segment back to a clean 0–1 for the lerp.
    // Reused across every call so we don't allocate a fresh {px,py} per packet per
    // frame (~60 objects × 60fps of garbage otherwise). Callers read it immediately.
    const posScratch = { px: 0, py: 0 }
    function packetPos(ei, t) {
      const [ai, bi] = HERO_EDGES[ei]
      const a = centres[ai], b = centres[bi]
      if (!a || !b) return null                  // node positions not ready yet
      const dx = Math.abs(b.cx - a.cx), dy = Math.abs(b.cy - a.cy)
      const cornerT = (dx + dy) > 0 ? dy / (dx + dy) : 0.5
      if (t < cornerT) {                          // first leg: vertical, x fixed at a.cx
        const s = cornerT > 0 ? t / cornerT : 0
        posScratch.px = a.cx; posScratch.py = lerp(a.cy, b.cy, s)
        return posScratch
      }
      const s = cornerT < 1 ? (t - cornerT) / (1 - cornerT) : 1  // second leg: horizontal
      posScratch.px = lerp(a.cx, b.cx, s); posScratch.py = b.cy
      return posScratch
    }

    // (Re)spawn a packet at the off-screen end of a RANDOM feed vein with a short
    // random delay (a `t` just outside [0,1] draws clamped at the off-canvas feed
    // node - invisible), so every dot visibly enters from the edge. `dir` is chosen
    // so the packet travels toward the LOWER-dist end (i.e. downhill toward the
    // anchor): if node na is closer to the anchor we go b>a (dir -1), else a>b (+1).
    // NOTE: this is a FUNCTION DECLARATION, so it's "hoisted" - callable above where
    // it's defined (the packets array up top already calls it). That hoisting is
    // why the packet-init code higher in the file works despite appearing earlier.
    function respawnPacket(p) {
      const ei = feedEdges[Math.floor(Math.random() * feedEdges.length)]
      p.edge = ei
      const [na, nb] = HERO_EDGES[ei]
      p.dir = dist[na] <= dist[nb] ? -1 : 1
      const delay = Math.random() * 0.6
      p.t = p.dir === 1 ? -delay : 1 + delay
    }

    // Steady re-release of a drained packet. Unlike respawnPacket (used once at
    // init for a scattered opening state), this drives the ongoing cadence:
    //   • round-robin the next feed vein so releases spread across the sources; and
    //   • schedule the packet's ENTRY at `nextSlot` - never sooner than EMIT_GAP
    //     after the previous release - and record how long it must wait off-screen
    //     in `p.wait` (ms). Simultaneous drains therefore fan out into an evenly
    //     spaced stream instead of re-entering as a burst. When drains are already
    //     sparse, nextSlot falls behind `ts`, wait is 0, and release is immediate -
    //     so this only ever SMOOTHS bursts, it never adds idle gaps.
    function emitPacket(p, ts) {
      const ei = feedOrder[emitCursor % feedOrder.length]
      emitCursor++
      p.edge = ei
      const [na, nb] = HERO_EDGES[ei]
      p.dir = dist[na] <= dist[nb] ? -1 : 1
      p.t = p.dir === 1 ? 0 : 1                 // parked at the off-screen feed end
      nextSlot = Math.max(ts, nextSlot + EMIT_GAP)
      p.wait = nextSlot - ts                    // ms to sit off-screen before flowing in
    }

    // -- Drawing --
    // Each draw* function paints one LAYER of the frame. Canvas is immediate-mode:
    // we clear and repaint everything every frame (see drawFrame). ctx.save()/
    // ctx.restore() bracket temporary style changes so they don't leak to later draws.
    // Scratch buffer (flat triples a,b,lit) for the few cursor-lit veins; refilled
    // every frame. Declared once so the batch loop below doesn't allocate.
    const litEdges = []
    function drawEdges(ts) {
      // Width + dash pattern are identical for every vein, so set them ONCE for the
      // whole layer instead of per edge (setLineDash + save/restore per edge were the
      // dominant cost here). lineDashOffset scrolls the dashes > the "flow" look.
      ctx.lineWidth = 0.9
      ctx.setLineDash([4, 7])
      ctx.lineDashOffset = -(ts * 0.016)

      // Fast path: every UNLIT vein shares one alpha (the 0.05 lit floor), so collect
      // them all into a SINGLE path and stroke once. Only veins with a cursor-lit
      // endpoint need their own brighter alpha - defer those to a short second pass.
      litEdges.length = 0
      ctx.beginPath()
      HERO_EDGES.forEach(([ai, bi]) => {
        const a = centres[ai], b = centres[bi]
        if (!a || !b) return
        const lit = Math.max(a.lit, b.lit, 0.05)  // brighter if either end is hovered
        if (lit > 0.05) { litEdges.push(a, b, lit); return }
        ctx.moveTo(a.cx, a.cy)                     // elbow: down then across
        ctx.lineTo(a.cx, b.cy)
        ctx.lineTo(b.cx, b.cy)
      })
      ctx.strokeStyle = 'rgba(255,100,40,0.119)'   // == 0.10 + 0.05*0.38, the lit floor
      ctx.stroke()

      for (let i = 0; i < litEdges.length; i += 3) {   // the handful of hovered veins
        const a = litEdges[i], b = litEdges[i + 1], lit = litEdges[i + 2]
        ctx.beginPath()
        ctx.moveTo(a.cx, a.cy)
        ctx.lineTo(a.cx, b.cy)
        ctx.lineTo(b.cx, b.cy)
        // A lit vein thickens as well as brightens - alpha alone on a 0.9px
        // dashed hairline barely registers against the background.
        ctx.strokeStyle = `rgba(255,${(120 + lit * 50) | 0},40,${(0.10 + lit * 0.62).toFixed(3)})`
        ctx.lineWidth = 0.9 + lit * 1.2
        ctx.stroke()
      }
      ctx.lineWidth = 0.9                          // restore the shared vein width
      ctx.setLineDash([])                          // reset so later layers draw solid
    }

    // dt = milliseconds since the previous frame. Multiplying motion by (dt/16.7)
    // makes speed FRAME-RATE INDEPENDENT: 16.7ms ≈ one 60fps frame, so on a slower
    // or faster display the dots still move at the same real-world speed.
    // Parallel numeric buffers for the unlit packets (the common case); reused each
    // frame to avoid per-packet allocation.
    const unlitPX = []
    const unlitPY = []
    function drawPackets(ts, dt) {
      unlitPX.length = 0
      unlitPY.length = 0
      packets.forEach((p) => {
        // Off-screen release delay: a freshly drained packet waits at its feed vein
        // until its scheduled slot (see emitPacket), keeping emission evenly paced.
        // While waiting it sits at the off-canvas feed node - skip advance + draw.
        if (p.wait > 0) { p.wait -= dt; return }
        p.t += p.speed * p.dir * (dt / 16.7)     // advance progress along the edge
        // "arrived" = reached the downhill end of the current edge (t past 1 going
        // forward, or past 0 going backward). headNode = the node it just reached.
        const arrived = p.dir === 1 ? p.t >= 1 : p.t <= 0
        if (arrived) {
          const [ai, bi] = HERO_EDGES[p.edge]
          const headNode = p.dir === 1 ? bi : ai

          if (headNode === EXIT_INDEX) {
            // Drained off the bottom of the canvas. Hand it to the steady-release
            // emitter, which schedules an evenly-paced re-entry on a fresh feed
            // vein - keeps traffic perpetual without bursty re-emission.
            emitPacket(p, ts)
            return                                 // early-return: done with this packet this frame
          }
          if (headNode === ANCHOR_INDEX) {
            // Reached the anchor: don't absorb - route the packet DOWN the drain
            // vein so it flows out the canvas bottom into the stats section
            // (clipped there, no fade), then respawns when it reaches EXIT_INDEX.
            p.edge = exitEdgeIndex
            const [na] = HERO_EDGES[exitEdgeIndex]
            if (na === ANCHOR_INDEX) { p.t = 0; p.dir = 1 }
            else { p.t = 1; p.dir = -1 }
            return                                 // early-return: done with this packet this frame
          }
          // Otherwise, hop to a neighbouring edge that leads FURTHER downhill
          // (strictly lower dist). `.filter` keeps only those closer-to-anchor options.
          const options = adj[headNode].filter(({ to }) => dist[to] < dist[headNode])
          if (options.length) {
            const pick = options[Math.floor(Math.random() * options.length)]  // random of them
            p.edge = pick.ei
            // Set t/dir so the packet enters the new edge from the headNode end.
            const [na] = HERO_EDGES[pick.ei]
            if (na === headNode) { p.t = 0; p.dir = 1 }
            else { p.t = 1; p.dir = -1 }
          } else {
            p.t = p.dir === 1 ? 0 : 1               // dead end: clamp (shouldn't happen)
          }
        }

        // Clamp t into [0,1] for drawing (off-screen delay values shouldn't draw
        // mid-edge). Math.max(0, Math.min(1, t)) is the standard clamp idiom.
        const pos = packetPos(p.edge, Math.max(0, Math.min(1, p.t)))
        if (!pos) return
        // Size/brightness/colour all scale with `lit` (hover glow). `?.lit ?? 0`
        // safely reads lit even if a centre is missing, defaulting to 0.
        const [ai, bi] = HERO_EDGES[p.edge]
        const lit = Math.max(centres[ai]?.lit ?? 0, centres[bi]?.lit ?? 0, 0.12)
        // Unlit packets (the vast majority) all share one size/colour > stash their
        // positions and batch-draw them in two paths below. Only cursor-lit packets
        // vary, so those are drawn individually here.
        if (lit <= 0.12) { unlitPX.push(pos.px); unlitPY.push(pos.py); return }
        const sz = 2.2 + lit * 1.8
        const alpha = 0.45 + lit * 0.45
        const g = 100 + Math.floor(lit * 80)     // green channel > shifts orange>yellow

        ctx.beginPath()
        ctx.arc(pos.px, pos.py, sz, 0, Math.PI * 2)   // the dot itself (full circle)
        ctx.fillStyle = `rgba(255,${g},40,${alpha.toFixed(3)})`
        ctx.fill()
        ctx.beginPath()
        ctx.arc(pos.px, pos.py, sz + 2.5, 0, Math.PI * 2)  // faint halo around it
        ctx.fillStyle = `rgba(255,160,60,${(alpha * 0.2).toFixed(3)})`
        ctx.fill()
      })

      // Batched unlit packets: one path for every dot, one for every halo. Values are
      // the lit-floor constants (lit = 0.12): sz = 2.2 + 0.12*1.8, alpha = 0.504,
      // g = 109, halo alpha = 0.504*0.2. moveTo before each arc keeps the sub-circles
      // from being joined by stray lines.
      const nUnlit = unlitPX.length
      if (nUnlit) {
        const sz = 2.416
        ctx.fillStyle = 'rgba(255,109,40,0.504)'
        ctx.beginPath()
        for (let i = 0; i < nUnlit; i++) {
          ctx.moveTo(unlitPX[i] + sz, unlitPY[i])
          ctx.arc(unlitPX[i], unlitPY[i], sz, 0, Math.PI * 2)
        }
        ctx.fill()
        const hz = sz + 2.5
        ctx.fillStyle = 'rgba(255,160,60,0.101)'
        ctx.beginPath()
        for (let i = 0; i < nUnlit; i++) {
          ctx.moveTo(unlitPX[i] + hz, unlitPY[i])
          ctx.arc(unlitPX[i], unlitPY[i], hz, 0, Math.PI * 2)
        }
        ctx.fill()
      }
    }

    // Draw all the graph nodes: an outer dashed ring, an inner filled circle, a
    // centre dot and the text label. Every visual property (radius r, alphas)
    // interpolates with `lit` so a hovered node grows and brightens.
    // Drawn in LAYER passes (all rings, then all inner circles, then all centre dots,
    // then all labels) rather than fully painting one node at a time. That lets every
    // pass batch its unlit nodes - which share one alpha/size - into a single path,
    // and set invariant state (dash, font) once instead of 18× per frame. Nodes don't
    // overlap on screen, so the per-node front-to-back order is preserved within each.
    // NB: indices >= FEED_START are helper/feed nodes and are never drawn.
    const LAST_DRAWN = FEED_START               // exclusive upper bound of visible nodes
    // A soft accent bloom, baked ONCE into an offscreen canvas and stamped under
    // each lit node with drawImage. The alternative - createRadialGradient per
    // lit node per frame - allocates a gradient object 60×/sec for every node
    // near the cursor, which is exactly the per-frame churn the rest of this
    // file goes out of its way to avoid.
    const HALO_R = 34
    let haloSprite = null
    function getHalo() {
      if (haloSprite) return haloSprite
      const c = document.createElement('canvas')
      c.width = c.height = HALO_R * 2
      const g2 = c.getContext('2d')
      const grad = g2.createRadialGradient(HALO_R, HALO_R, 0, HALO_R, HALO_R, HALO_R)
      grad.addColorStop(0, 'rgba(255,140,50,0.55)')
      grad.addColorStop(0.45, 'rgba(255,110,40,0.18)')
      grad.addColorStop(1, 'rgba(255,100,40,0)')
      g2.fillStyle = grad
      g2.fillRect(0, 0, HALO_R * 2, HALO_R * 2)
      haloSprite = c
      return c
    }

    function drawNodes() {
      let idx, n, r

      // -- bloom under lit nodes (drawn first so everything else sits on top) --
      const halo = getHalo()
      for (idx = 0; idx < LAST_DRAWN; idx++) {
        n = centres[idx]
        if (n.lit <= 0) continue
        const s = HALO_R * (0.7 + n.lit * 0.55)   // grows with the glow
        ctx.globalAlpha = n.lit
        ctx.drawImage(halo, n.cx - s, n.cy - s, s * 2, s * 2)
      }
      ctx.globalAlpha = 1

      // -- outer dashed rings --
      ctx.setLineDash([2, 4])
      ctx.lineWidth = 0.8
      ctx.beginPath()                            // batch: unlit rings (radius 12, alpha 0.06)
      for (idx = 0; idx < LAST_DRAWN; idx++) {
        n = centres[idx]
        if (n.lit > 0) continue
        ctx.moveTo(n.cx + 12, n.cy)
        ctx.arc(n.cx, n.cy, 12, 0, Math.PI * 2)
      }
      ctx.strokeStyle = 'rgba(255,100,40,0.060)'  // (0.12 + 0*0.55) * 0.5
      ctx.stroke()
      for (idx = 0; idx < LAST_DRAWN; idx++) {    // lit rings, individual alpha
        n = centres[idx]
        if (n.lit <= 0) continue
        r = 5 + n.lit * 4
        ctx.beginPath()
        ctx.arc(n.cx, n.cy, r + 7, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255,100,40,${((0.12 + n.lit * 1.05) * 0.62).toFixed(3)})`
        ctx.stroke()
      }
      ctx.setLineDash([])

      // -- inner filled circles (fill = nodeFill for all > one batch) --
      ctx.beginPath()
      for (idx = 0; idx < LAST_DRAWN; idx++) {
        n = centres[idx]
        r = 5 + n.lit * 4
        ctx.moveTo(n.cx + r, n.cy)
        ctx.arc(n.cx, n.cy, r, 0, Math.PI * 2)
      }
      ctx.fillStyle = nodeFill
      ctx.fill()
      ctx.lineWidth = 1.2
      ctx.beginPath()                            // batch: unlit inner strokes (alpha 0.32)
      for (idx = 0; idx < LAST_DRAWN; idx++) {
        n = centres[idx]
        if (n.lit > 0) continue
        ctx.moveTo(n.cx + 5, n.cy)
        ctx.arc(n.cx, n.cy, 5, 0, Math.PI * 2)
      }
      ctx.strokeStyle = 'rgba(255,100,40,0.320)'
      ctx.stroke()
      for (idx = 0; idx < LAST_DRAWN; idx++) {    // lit inner strokes, individual
        n = centres[idx]
        if (n.lit <= 0) continue
        r = 5 + n.lit * 4
        ctx.beginPath()
        ctx.arc(n.cx, n.cy, r, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255,${(120 + n.lit * 60) | 0},40,${Math.min(1, 0.32 + n.lit * 0.68).toFixed(3)})`
        ctx.lineWidth = 1.2 + n.lit * 1.8
        ctx.stroke()
      }

      // -- centre dots --
      ctx.beginPath()                            // batch: unlit centre dots (alpha 0.32)
      for (idx = 0; idx < LAST_DRAWN; idx++) {
        n = centres[idx]
        if (n.lit > 0) continue
        ctx.moveTo(n.cx + 2.5, n.cy)
        ctx.arc(n.cx, n.cy, 2.5, 0, Math.PI * 2)
      }
      ctx.fillStyle = 'rgba(255,140,40,0.320)'
      ctx.fill()
      for (idx = 0; idx < LAST_DRAWN; idx++) {    // lit centre dots, individual
        n = centres[idx]
        if (n.lit <= 0) continue
        ctx.beginPath()
        ctx.arc(n.cx, n.cy, 2.5, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,${140 + Math.floor(n.lit * 80)},40,${(0.32 + n.lit * 0.65).toFixed(3)})`
        ctx.fill()
      }

      // -- labels (text can't batch, but font/align are set once, not per node) --
      ctx.font = `500 8px 'DM Mono','Courier New',monospace`
      ctx.textAlign = 'center'
      for (idx = 0; idx < LAST_DRAWN; idx++) {
        n = centres[idx]
        r = 5 + n.lit * 4
        const lines = (HERO_NODES[idx].label || '').split('\n')
        ctx.fillStyle = `rgba(${inkRGB},${Math.min(1, 0.20 + n.lit * 0.80).toFixed(3)})`
        for (let li = 0; li < lines.length; li++) {
          ctx.fillText(lines[li], n.cx, n.cy + r + 12 + li * 10)
        }
      }
    }

    // drawFrame paints ONE complete frame: clear, recompute hover glow from the
    // cursor, then draw edges > packets > nodes (back to front). Called every rAF
    // tick when animating, or once for the static/reduced-motion build.
    function drawFrame(ts, dt) {
      const W = canvas.width / devicePixelRatio
      const H = canvas.height / devicePixelRatio
      ctx.clearRect(0, 0, W, H)                   // wipe last frame

      // Read the shared cursor ref (hero-relative x/y). `= -999` defaults mean "no
      // cursor" when the object is empty; `|| {}` guards a null ref. Because this is
      // a REF we read the freshest value here without React re-rendering.
      const { mx = -999, my = -999 } = cursorRef?.current || {}
      const cursorActive = mx > 0
      // Per node: `lit` = 1 at the cursor, fading linearly to 0 at 180px. Helper/feed
      // nodes are never drawn, so skip them; when the cursor is off-canvas every node
      // is 0, so skip the distance maths entirely. (√ inlined over Math.hypot, which
      // is notably slower for the 2-arg case in most engines.)
      for (let i = 0; i < centres.length; i++) {
        const n = centres[i]
        if (!cursorActive || i >= FEED_START) { n.lit = 0; continue }
        const dx = mx - n.cx, dy = my - n.cy
        const d = Math.sqrt(dx * dx + dy * dy)
        // Linear falloff reaches full brightness only at zero distance, so the
        // glow used to be near-invisible unless the cursor sat exactly on a node.
        // Widening the reach (LIT_RADIUS) and easing the ramp (sqrt pushes the
        // curve up: 0.5 of the way in now reads 0.71, not 0.5) makes the
        // highlight land while the cursor is merely NEAR the node.
        n.lit = d < LIT_RADIUS ? Math.min(1, Math.sqrt(1 - d / LIT_RADIUS) * LIT_BOOST) : 0
      }

      drawEdges(ts)
      if (!reduceMotion) drawPackets(ts, dt)      // skip moving dots when reduced-motion
      drawNodes()
    }

    // -- Animation loop, paused off-screen --
    // rafId holds the current requestAnimationFrame handle so cleanup can cancel it.
    let rafId = 0
    let inView = true
    // IntersectionObserver flips `inView` as the canvas scrolls in/out of the
    // viewport. When off-screen the loop still ticks but SKIPS drawing (see below),
    // saving CPU/battery - a common perf convention for canvas animations here.
    const io = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true
    }, { threshold: 0 })
    io.observe(canvas)

    // The heartbeat. requestAnimationFrame(loop) asks the browser to call `loop`
    // before the next repaint (~60×/sec), and we immediately re-schedule the next
    // one at the top - that's what makes it repeat. `ts` is a timestamp the browser
    // passes in. dt = time since last frame, capped at 48ms so a big pause (e.g.
    // tab was backgrounded) doesn't make packets teleport.
    function loop(ts) {
      rafId = requestAnimationFrame(loop)
      if (!inView) return                        // off-screen: keep looping, don't draw
      const dt = lastTs ? Math.min(48, ts - lastTs) : 16.7
      lastTs = ts
      drawFrame(ts, dt)
    }

    // Kick things off: reduced-motion users get a single static frame and NO loop;
    // everyone else starts the rAF loop.
    initialised = true                           // resize redraws are safe from here on
    if (reduceMotion) {
      drawFrame(0, 0)
    } else {
      rafId = requestAnimationFrame(loop)
    }

    // CLEANUP FUNCTION - React calls this when the component unmounts OR before the
    // effect re-runs (deps changed). It tears down EVERYTHING we created above so
    // nothing keeps running or leaks: cancel the animation frame and disconnect both
    // observers. Forgetting this is the classic canvas/React memory leak.
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      io.disconnect()
    }
    // Dependency array: re-run the whole effect only if the cursor ref, the centres
    // callback, or the reduced-motion preference changes. It deliberately does NOT
    // list the graph data (module-level constants that never change).
  }, [cursorRef, onCentresUpdate, reduceMotion])

  // The only JSX: a single <canvas>. `ref={canvasRef}` wires the DOM node into our
  // ref so the effect can draw on it. aria-hidden hides this decorative graphic
  // from screen readers; pointerEvents:'none' lets clicks pass THROUGH to the
  // content beneath (the canvas is a full-bleed background layer at zIndex 2).
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 2,
        pointerEvents: 'none',
      }}
    />
  )
}
