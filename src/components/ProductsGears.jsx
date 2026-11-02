import { useEffect, useMemo, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { MODULE_ACCENTS } from './productsData'

/**
 * ProductsGears - the ERP "machinery" behind the Products section.
 *
 * Declarative rewrite of the old imperative version:
 *   • no DOM appends in effects (the old code double-built in StrictMode)
 *   • rotation via the global spinCW/spinCCW CSS keyframes
 *   • colours come from CSS tokens (--neosys-color-gear-line / --neosys-color-gear-fill-*)
 *     so retuning the palette in globals.css recolours the gears automatically
 *   • a data conduit drops from the section's top edge into the top gear,
 *     with packets (SMIL animateMotion) feeding it - the wisps' energy from
 *     the hero continues into the module machinery
 *   • the gear mapped to the active tab is highlighted in that module's accent
 *
 * ARRANGEMENT - a "mountain" gear train, one gear per module:
 *
 *                 [T]  jobs (smallest - the peak)
 *               ⚙︎    ⚙︎
 *        [L] media       [R] finance
 *       (biggest)          (bigger)
 *
 *   T is an IDLER: it meshes with BOTH base gears, joining all three into a
 *   single connected train. L and R therefore spin the same direction, which
 *   is exactly why they cannot ALSO mesh with each other (three external
 *   gears pairwise meshed is a physical impossibility - the loop jams), so
 *   the base pair sits a few px apart at the valley floor, tips almost
 *   brushing.
 *
 * MESHING RULES (hold for every frame of the animation):
 *   • one shared module: rp = MODULE·n/2, so all teeth are the same size
 *   • centre distance between meshing gears = sum of pitch radii, exactly
 *   • DEDENDUM > ADDENDUM, so tooth tips clear the opposing root circle
 *   • phases chain L > T > R via meshPhase(), so a tooth always lands in a
 *     gap; spin periods ∝ tooth count keep the alignment true forever
 */

const TAU = Math.PI * 2

// Shared tooth geometry - one module for the whole train
const MODULE = 18.75          // 2·rp / n - identical for all gears
const ADDENDUM = 14           // tooth height above the pitch circle
const DEDENDUM = 19           // gap depth below it (> ADDENDUM ⇒ tip clearance)
const HALF_TOOTH = 0.17       // tip half-width, fraction of the tooth angle
const HALF_SPACE = 0.27       // root half-width - tips are narrower than gaps

function gearPath(n, rPitch) {
  const rOuter = rPitch + ADDENDUM
  const rInner = rPitch - DEDENDUM
  const toothAngle = TAU / n
  const halfTooth = toothAngle * HALF_TOOTH
  const halfSpace = toothAngle * HALF_SPACE
  const pts = []
  for (let i = 0; i < n; i++) {
    const base = i * toothAngle
    pts.push([rInner * Math.cos(base - halfSpace), rInner * Math.sin(base - halfSpace)])
    pts.push([rOuter * Math.cos(base - halfTooth), rOuter * Math.sin(base - halfTooth)])
    pts.push([rOuter * Math.cos(base + halfTooth), rOuter * Math.sin(base + halfTooth)])
    pts.push([rInner * Math.cos(base + halfSpace), rInner * Math.sin(base + halfSpace)])
  }
  let d = `M ${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`
  for (let i = 1; i < pts.length; i++) d += ` L ${pts[i][0].toFixed(2)},${pts[i][1].toFixed(2)}`
  return d + ' Z'
}

/**
 * Initial rotation (rad) for a gear meshing with `driver` (which itself sits
 * at rotation `driverPhase`), whose centre lies at absolute angle `alpha`
 * (rad) from the driver's centre. Guarantees a driver tooth always meets a
 * driven-gear gap. Chainable: feed one result in as the next driverPhase.
 */
function meshPhase(driver, driverPhase, driven, alpha) {
  const pDriver = TAU / driver.n
  const pDriven = TAU / driven.n
  const beta = (((alpha - driverPhase) % pDriver) + pDriver) % pDriver
  const phi = alpha + Math.PI + pDriven / 2 + (driver.n / driven.n) * beta
  return ((phi % pDriven) + pDriven) % pDriven
}

// -- The three module gears --
// Sizes: media (L) biggest, finance (R) bigger, jobs (T) smallest peak.
const gL = { n: 22, rp: (MODULE * 22) / 2, stroke: 2.0 }   // rp 206.25 - media
const gT = { n: 14, rp: (MODULE * 14) / 2, stroke: 1.7 }   // rp 131.25 - jobs
const gR = { n: 18, rp: (MODULE * 18) / 2, stroke: 1.85 }  // rp 168.75 - finance

// Peak gear position; base gears hang down-left / down-right from it at an
// exact meshing distance (sum of pitch radii). The two angles are tuned so
// the base gears' tip circles pass ~12px apart at the valley floor - as close
// as same-direction gears can get without their teeth colliding.
gT.cx = 660; gT.cy = 185
const angTL = (133 * Math.PI) / 180  // T > L direction
const angTR = (52 * Math.PI) / 180   // T > R direction
gL.cx = gT.cx + (gT.rp + gL.rp) * Math.cos(angTL); gL.cy = gT.cy + (gT.rp + gL.rp) * Math.sin(angTL)
gR.cx = gT.cx + (gT.rp + gR.rp) * Math.cos(angTR); gR.cy = gT.cy + (gT.rp + gR.rp) * Math.sin(angTR)

// Phase chain: L is the root; T meshes L, then R meshes T.
const PHASE_L = 0
const PHASE_T = meshPhase(gL, PHASE_L, gT, angTL + Math.PI) // α: L > T
const PHASE_R = meshPhase(gT, PHASE_T, gR, angTR)           // α: T > R
const DEG = 180 / Math.PI

// Period ∝ tooth count ⇒ equal tooth-passing rate at every mesh point.
// L cw > T ccw > R cw (each mesh flips the direction).
const TOOTH_PERIOD = 22 / 16 // s per tooth - same visual speed as the old train
const DUR_L = TOOTH_PERIOD * gL.n
const DUR_T = TOOTH_PERIOD * gT.n
const DUR_R = TOOTH_PERIOD * gR.n

// Which gear lights up per module tab
const TAB_GEAR = { media: 'L', jobs: 'T', finance: 'R' }

// A small SUB-COMPONENT used only within this file (not exported). React lets you
// define helper components like this and reuse them - here it's rendered three
// times (one per gear) in the main component below.
// Props: g (gear geometry), phase (start rotation°), dir ('cw'/'ccw'), dur (spin
// seconds), active (is this the highlighted module?), accent (highlight colour),
// animate (motion allowed?).
function Gear({ g, phase, dir, dur, active, accent, animate }) {
  // useMemo caches the (moderately expensive) gear outline path string and only
  // recomputes it when `g` changes. WHY useMemo: gearPath builds many points; we
  // don't want to redo that on every re-render (e.g. when the active tab changes)
  // if the gear's geometry hasn't changed. The [g] dep array controls that.
  const d = useMemo(() => gearPath(g.n, g.rp), [g])
  return (
    <g>
      <g transform={`translate(${g.cx},${g.cy}) rotate(${phase.toFixed(3)})`}>
        {/* Conditional inline style: when animating, apply a CSS animation using
            the global spinCW/spinCCW keyframes at this gear's duration; when not
            animating, style is `undefined` (no animation). transformBox/origin
            make it rotate about its own centre. */}
        <g
          style={animate ? {
            animation: `${dir === 'cw' ? 'spinCW' : 'spinCCW'} ${dur}s linear infinite`,
            transformBox: 'fill-box',
            transformOrigin: 'center',
          } : undefined}
        >
          {/* The gear body. Ternaries pick the accent colour + glow filter when
              this gear is the active module, else the neutral theme line colour
              and no filter. fill="url(#gearFill)" references the gradient defined
              in <defs> below. */}
          <path
            d={d}
            fill="url(#gearFill)"
            stroke={active ? accent : 'var(--neosys-color-gear-line)'}
            strokeWidth={g.stroke}
            strokeLinejoin="round"
            filter={active ? 'url(#gearSoftGlow)' : undefined}
          />
        </g>
      </g>
      {/* decorative hub ring (static) - no fill so the gear body's gradient
          runs uninterrupted underneath (no colour-mismatch disc) */}
      <circle
        cx={g.cx} cy={g.cy} r={g.rp * 0.42}
        fill="none"
        stroke={active ? accent : 'var(--neosys-color-gear-line)'}
        strokeWidth="1.6"
        filter={active ? 'url(#gearSoftGlow)' : undefined}
      />
      {/* && short-circuit: only the active gear gets an extra outer halo ring. */}
      {active && (
        <circle
          cx={g.cx} cy={g.cy} r={g.rp + ADDENDUM + 22}
          fill="none" stroke={accent} strokeWidth="1" strokeOpacity="0"
          filter="url(#gearHalo)"
        />
      )}
    </g>
  )
}

// The exported component. Prop `activeTab` ('media'|'jobs'|'finance') comes from
// the Products section and decides which gear is highlighted.
export default function ProductsGears({ activeTab }) {
  // Look up the accent colour for the active module, default brand orange.
  const accent = MODULE_ACCENTS[activeTab] ?? '#ff6428'
  // Which of the three gears (L/T/R) corresponds to the active tab.
  const activeGear = TAB_GEAR[activeTab]
  const animate = !usePrefersReducedMotion()

  // Pause everything while off-screen: pauseAnimations() freezes the SMIL
  // conduit/packets, data-paused freezes the CSS gear spin (see globals.css) -
  // both keep their phase, so nothing jumps on resume.
  const svgRef = useRef(null)
  // Effect: watch the SVG's visibility and pause/resume both animation systems
  // (SMIL via (un)pauseAnimations, CSS gear-spin via a data-paused attribute the
  // stylesheet keys off). Re-runs if `animate` changes.
  useEffect(() => {
    if (!animate) return
    const svg = svgRef.current
    if (!svg) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        svg.unpauseAnimations()
        svg.removeAttribute('data-paused')
      } else {
        svg.pauseAnimations()
        svg.setAttribute('data-paused', '')
      }
    }, { threshold: 0 })
    io.observe(svg)
    return () => io.disconnect()
  }, [animate])

  return (
    <svg
      ref={svgRef}
      className="products-gears-bg"
      viewBox="0 0 1080 700"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{
        // top: 0 keeps the machinery inside this section - nothing pokes into
        // the stats band above; the eased bottom mask fades it out before the
        // product mockup below (multiple stops = no visible fade-onset band).
        position: 'absolute', top: 0, right: -60,
        width: 1080, height: 700,
        pointerEvents: 'none', zIndex: 0, opacity: 0.34,
        WebkitMaskImage:
          'linear-gradient(to bottom, black 48%, rgba(0,0,0,.72) 63%, rgba(0,0,0,.32) 77%, transparent 90%)',
        maskImage:
          'linear-gradient(to bottom, black 48%, rgba(0,0,0,.72) 63%, rgba(0,0,0,.32) 77%, transparent 90%)',
        overflow: 'visible',
      }}
    >
      <defs>
        {/* userSpaceOnUse: ONE continuous gradient field across the whole
            cluster - every element samples the same colour at the same spot,
            so overlapping shapes can never show a mismatched patch */}
        <linearGradient
          id="gearFill" gradientUnits="userSpaceOnUse"
          x1="180" y1="0" x2="1050" y2="700"
        >
          <stop offset="0%" style={{ stopColor: 'var(--neosys-color-gear-fill-start)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--neosys-color-gear-fill-end)' }} />
        </linearGradient>
        <filter id="gearSoftGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="gearHalo" x="-80%" y="-80%" width="360%" height="360%">
          <feGaussianBlur stdDeviation="18" result="blur" />
          <feColorMatrix
            in="blur" type="matrix"
            values="1 0.4 0 0 0  0.4 0.25 0 0 0  0 0 0.3 0 0  0 0 0 2.2 0"
            result="colored"
          />
          <feMerge><feMergeNode in="colored" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Render the three gears, passing each its precomputed geometry, start
          phase (radians>degrees via *DEG), spin direction/duration, and whether
          it's the active one. active={activeGear === 'L'} is a boolean expression
          evaluated inline. */}
      <Gear g={gL} phase={PHASE_L * DEG} dir="cw"  dur={DUR_L} active={activeGear === 'L'} accent={accent} animate={animate} />
      <Gear g={gT} phase={PHASE_T * DEG} dir="ccw" dur={DUR_T} active={activeGear === 'T'} accent={accent} animate={animate} />
      <Gear g={gR} phase={PHASE_R * DEG} dir="cw"  dur={DUR_R} active={activeGear === 'R'} accent={accent} animate={animate} />
    </svg>
  )
}
