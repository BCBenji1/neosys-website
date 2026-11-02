/**
 * Products.jsx - NEOSYS Platform Section
 * --
 * Layout:
 *   SECTION  - eyebrow + title + tab bar + two-column overview
 *              (desc + feature grid + explore button | MockupPanel + float cards)
 *   MODAL    - full-viewport PAGED scrollytelling (clip-path circle open from button)
 *              LEFT  : always-visible stepper rail + a single paged content pane
 *                      (StepPane) - one wheel tick / swipe / click = one step
 *              RIGHT : MockupPanel + scan line + float cards + CTA, pages in sync
 *              TOP   : progress bar + step dots + counter + close
 *
 * WHERE TO EDIT CONTENT
 * --
 * > ALL STEP TEXT, ICONS, CALLOUTS, FLOAT CARDS  > productsData.js  PRODUCTS
 * > ALL PANEL DATA (charts, pipelines, rings, rows) > productsData.js  PANEL_CONTENT
 * > SECTION EYEBROW / TITLE                       > search 'The Platform' below
 * > CTA LINK + TEXT                               > search 'REQUEST A DEMO' below
 * > MODAL BADGE TEXT                              > search 'INTERACTIVE WALKTHROUGH'
 * > FOOTER TEXT                                   > MockupPanel.jsx search 'NEOSYS v4.1'
 *
 * WHERE TO EDIT LAYOUT / ANIMATION
 * --
 * > Products.module.css - section, tabs, overview grid, modal shell,
 *                         step cards, progress bar, scan line, CTA strip
 * > MockupPanel.module.css - panel chrome, bars, pipeline, ring, badges
 * --
 */

import { useState, useCallback, useEffect, useRef, useId, lazy, Suspense } from 'react'
import { useIsMobile } from '../hooks/useIsMobile'
import { useReveal } from '../hooks/useReveal'
import { useScrollLock } from '../hooks/useScrollLock'

import MockupPanel from './MockupPanel'
import TitleLines from './TitleLines'
import AdCard from './AdCard'
import Chevron from './Chevron'
import ExploreModalMobile from './ExploreModalMobile'
import styles from './Products.module.css'
import { PRODUCTS, TABS, TAB_LABELS, MODULE_ACCENTS, PANEL_CONTENT } from './productsData'
import { PRODUCTS_HEADER } from '../data/siteData'

// CODE-SPLIT. The gears are decorative, desktop-only (see the !isMobile gate at
// the render site) and below the fold, but a static import put them in the main
// bundle for every phone that would never mount them. 2026-09-19 audit §8.
const ProductsGears = lazy(() => import('./ProductsGears'))


// --
// HOOKS
// --

/**
 * useModuleTransition
 * exit (200ms) > flash (scan line fires) > enter (350ms) > idle
 * > Adjust the three setTimeout values to change timing.
 */
// A CUSTOM HOOK (name starts with "use", calls other hooks). It encapsulates a
// little state machine for the tab-switch animation and returns { phase, run }.
function useModuleTransition() {
  // `phase` is the current animation stage, rendered into a data-attribute the CSS
  // reacts to. State because changing it must re-render.
  const [phase, setPhase] = useState('idle')
  // timers holds the pending setTimeout ids in a ref (an array). WHY a ref: we
  // need to remember these ids across renders to cancel them, but they aren't UI
  // - changing them shouldn't cause a re-render. Mutating timers.current is fine.
  const timers = useRef([])
  // Cancel all pending timers and reset the list. Not memoized because it's only
  // called internally.
  const clear  = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  // run(cb): kick off the exit>flash>enter>idle sequence, calling cb (which swaps
  // the tab) at the flash moment. useCallback keeps its identity stable so
  // consumers can safely list it in dependency arrays.
  const run    = useCallback((cb) => {
    clear()
    setPhase('exit')
    // Each setTimeout schedules the next phase; their ids are stored so clear()
    // can abort a sequence already in flight (e.g. rapid tab clicks).
    timers.current.push(setTimeout(() => { setPhase('flash'); cb() }, 200))
    timers.current.push(setTimeout(() => setPhase('enter'), 350))
    timers.current.push(setTimeout(() => setPhase('idle'),  700))
  }, [])
  // Effect whose ENTIRE body is a cleanup function: `() => () => clear()`. On
  // unmount it clears any dangling timers so they don't fire into a dead component.
  // Empty deps > the cleanup runs only at unmount.
  useEffect(() => () => clear(), [])
  return { phase, run }
}

/**
 * useLiquidIndicator
 * Slides the coloured underline between tab buttons.
 * > Transition speed lives in Products.module.css .liquidInd { transition }.
 */
// Custom hook that positions the sliding underline under the active tab. It reads
// the active tab's DOM node (from the tabRefs map) and writes the indicator's
// left/width to match. Runs whenever `active` changes > the underline glides to
// the new tab (CSS handles the transition).
function useLiquidIndicator(active, tabRefs, indRef) {
  useEffect(() => {
    const sync = () => {
      const el  = tabRefs.current[active] // the active tab button element
      const ind = indRef.current          // the underline element
      if (!el || !ind) return
      // offsetLeft/offsetWidth are the button's position/size within its parent;
      // copying them onto the indicator makes it sit exactly under that tab.
      ind.style.left  = `${el.offsetLeft}px`
      ind.style.width = `${el.offsetWidth}px`
    }
    sync()

    // Re-measure on resize too, not just on tab change. Below 900px the tabs are
    // equal thirds of the bar (Products.module.css), so their widths are tied to
    // the viewport - rotating a phone changes them underneath an indicator that
    // would otherwise keep its old numbers until the next tap. ResizeObserver
    // rather than a window resize listener because it also catches the bar
    // changing width without the window doing so (e.g. a scrollbar appearing).
    const bar = tabRefs.current[active]?.parentElement
    if (!bar || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(sync)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [active]) // re-run on tab change
}


// --
// VISUAL SUB-COMPONENTS
// --

/**
 * ScanLine - horizontal light sweep during tab/panel transitions.
 * > Purely decorative. Colour driven by --neosys-color-module-accent.
 * > Particle count: change [...Array(8)] to add/remove particles.
 */
// Prop `active` toggles the sweep on/off via a conditional class.
function ScanLine({ active }) {
  return (
    <div className={`${styles.scanLine} ${active ? styles.scanActive : ''}`} aria-hidden="true">
      <div className={styles.scanBar} />
      {/* [...Array(8)] makes an 8-slot array; .map renders 8 particle spans. The
          first .map arg `_` (the element) is unused - we only want the index `i`.
          style sets a CSS custom property --neosys-particle-index per particle so CSS can stagger
          each one. Quoting the key ('--neosys-particle-index') is required for custom-property names. */}
      {[...Array(8)].map((_, i) => (
        <span key={i} className={styles.particle} style={{ '--neosys-particle-index': i }} />
      ))}
    </div>
  )
}

/**
 * catmullRom - turn a list of [x,y] points into a smooth cubic-Bézier path `d`.
 * A straight polyline through six points reads as a zig-zag stub; the same six
 * points as a curve read as a continuous series, which is the whole difference
 * between "sparkline" and "chart" here. Each segment gets control points derived
 * from its NEIGHBOURS (the uniform Catmull-Rom form, tension 1/6), so the curve
 * passes exactly through every data point instead of approximating them.
 */
function catmullRom(p) {
  if (p.length < 2) return ''
  const n = (v) => v.toFixed(2)
  let d = `M${n(p[0][0])},${n(p[0][1])}`
  for (let i = 0; i < p.length - 1; i++) {
    // Clamp at both ends: the first point stands in for its own predecessor and
    // the last for its own successor, so the curve starts/ends cleanly.
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += `C${n(c1x)},${n(c1y)} ${n(c2x)},${n(c2y)} ${n(p2[0])},${n(p2[1])}`
  }
  return d
}

/**
 * Sparkline - mini SVG line chart inside float cards.
 * > DATA: floatCard.chart[] in productsData.js
 * > SIZE: .sparkline in Products.module.css - the SVG stretches to the card
 *   width (preserveAspectRatio="none"), so there is no fixed width here. It used
 *   to be a 64px box inside a ~300px card, which is why the line looked stunted.
 *   The stroke is vector-effect:non-scaling-stroke so stretching X without Y
 *   cannot smear it into a wedge.
 */
function Sparkline({ data, accent }) {
  // viewBox units only - the rendered size comes from CSS. Wide and short so the
  // curve has room to read as a trend line.
  const w = 160, h = 26, pad = 2
  // Math.max(...data) SPREADS the array into individual args (Math.max takes a
  // list, not an array). min/max/range normalise the values into the chart height.
  const max = Math.max(...data), min = Math.min(...data)
  const range = max - min
  const lastIdx = data.length - 1 || 1 // single-point data: avoid 0/0 > NaN
  // X spreads evenly across the width; Y is the value scaled into the height and
  // FLIPPED (1 - …) because SVG's y-axis grows downward. A FLAT series has no
  // range to normalise into - park it on the centre line, because pinned to the
  // floor it just reads as an underline rather than a chart.
  const pts = data.map((v, i) => [
    (i / lastIdx) * w,
    range === 0 ? h / 2 : pad + (1 - (v - min) / range) * (h - pad * 2),
  ])
  const line = catmullRom(pts)
  // Same curve, closed down the two sides to the baseline, for the soft fill that
  // gives the line some body. gradId must be unique per instance or every card
  // would share (and re-tint) the first one's gradient.
  const area = `${line}L${w},${h}L0,${h}Z`
  const gradId = useId()
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={styles.sparkline}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} stroke="none" />
      <path
        d={line}
        fill="none"
        stroke={accent}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/**
 * FloatCard - metric card shown below MockupPanel.
 * > CONTENT: productsData.js  floatCards[]  per step
 *   { label, value, unit, chart: number[], status }
 *   status: 'nominal' > green | 'warning' > yellow | 'critical' > red
 * > STAGGER: --neosys-animation-delay CSS var set per card in the caller
 */
// `delay = 0` gives the prop a default. Inline style passes the accent colour and
// a stagger delay to CSS as custom properties.
function FloatCard({ card, accent, delay = 0 }) {
  return (
    <div className={styles.floatCard} style={{ '--neosys-color-card-accent': accent, '--neosys-animation-delay': `${delay}ms` }}>
      <div className={styles.fcLabel}>{card.label}</div>
      <div className={styles.fcValue}>
        {card.value}<span className={styles.fcUnit}>{card.unit}</span>
      </div>
      {/* && short-circuit: render the Sparkline only if this card has chart data. */}
      {card.chart && <Sparkline data={card.chart} accent={accent} />}
      {/* styles[`status_${card.status}`] is a COMPUTED property lookup: it builds
          a class name from the status string (e.g. status_nominal) to colour the
          badge. .toUpperCase() displays the status in caps. */}
      <div className={`${styles.fcStatus} ${styles[`status_${card.status}`]}`}>
        <span className={styles.statusDot} />{card.status.toUpperCase()}
      </div>
    </div>
  )
}

/**
 * StepRailItem - compact always-visible entry in the left "rail".
 * Shows the bullet (number / checkmark) + connector line + a single-line
 * truncated headline. Click jumps straight to that step.
 * > CONTENT: productsData.js  PRODUCTS[key].steps[n].num
 * > Full headline is exposed via aria-label for screen readers - the
 *   visible headline lives in StepPane, which has the full pane width.
 */
function StepRailItem({ step, index, isActive, isDone, onClick, accent, total }) {
  return (
    <button
      className={styles.railItem}
      onClick={() => onClick(index)}
      style={{ '--neosys-color-accent-primary': accent }}
      // NOT role="tab". These rail items look like tabs but there is no
      // tabpanel for them to control and no aria-controls - role="tab" would
      // promise a tablist contract (arrow keys, one tab stop for the group)
      // that this rail does not implement. aria-current="step" is the honest
      // markup for "you are here in a process": a screen reader announces
      // "current step" and the buttons stay ordinary buttons. 2026-09-19
      // audit §3.2.
      aria-current={isActive ? 'step' : undefined}
      aria-label={`Step ${index + 1} of ${total}: ${step.headline}`}
    >
      <span className={styles.railGutter}>
        <span className={`${styles.stepBullet} ${isActive ? styles.stepBulletActive : ''}`}>
          {/* Ternary: the active step shows a checkmark icon; others show the
              step number. */}
          {isActive
            ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2.5" strokeLinecap="round" width="12" height="12" aria-hidden="true">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            : <span>{step.num}</span>
          }
        </span>
        {/* Draw the connector line for every item EXCEPT the last (index < total-1).
            `isDone` colours the connector for already-completed steps. */}
        {index < total - 1 && (
          <span className={`${styles.stepLine} ${isDone ? styles.stepLineActive : ''}`} />
        )}
      </span>
    </button>
  )
}

/**
 * StepPane - the single "page" of detail content for the active step.
 * Icon, headline, body copy and the data callout. The whole pane
 * transitions (exit/enter) in sync with the MockupPanel on the right
 * via the shared `phase` prop, driven by ExploreModal's changeStep().
 * > CONTENT: productsData.js  PRODUCTS[key].steps[n]
 * > ICON:    step.icon - SVG inner path data, 24×24 feather viewBox
 * > CALLOUT: step.dataCallout { value, label } - set null to hide
 * > TRANSITION: .step_exit / .step_enter / .step_idle in Products.module.css
 */
function StepPane({ step, accent, phase }) {
  // Guard clause: if there's no step data, render nothing. Returning null from a
  // component is React's way of saying "draw nothing here."
  if (!step) return null
  return (
    <div className={`${styles.stepPane} ${styles[`step_${phase}`]}`} style={{ '--neosys-color-accent-primary': accent }}>
      <div className={styles.paneIconWrap}>
        {/* > ICON: edit step.icon in productsData.js */}
        {/* dangerouslySetInnerHTML injects a raw HTML string (the SVG path markup)
            as this element's children. It's "dangerous" because raw HTML can carry
            injection risks - safe HERE because step.icon is our own trusted data,
            not user input. It's the escape hatch for setting innerHTML in JSX. */}
        <svg viewBox="0 0 24 24" fill="none" stroke={accent}
          strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
          dangerouslySetInnerHTML={{ __html: step.icon }} aria-hidden="true" />
      </div>
      {/* > HEADLINE: edit step.headline in productsData.js */}
      <h3 className={styles.paneHeadline}>{step.headline}</h3>
      {/* > BODY: edit step.body in productsData.js */}
      <p className={styles.paneBody}>{step.body}</p>
      {/* > CALLOUT: edit step.dataCallout - set null to hide */}
      {/* Render the callout block only when dataCallout exists (&& short-circuit). */}
      {step.dataCallout && (
        <div className={styles.stepCallout}>
          <div className={styles.calloutStat}>
            <span className={styles.calloutVal}>{step.dataCallout.value}</span>
            <span className={styles.calloutLbl}>{step.dataCallout.label}</span>
          </div>
          <div className={styles.calloutBar}>
            <div className={styles.calloutBarFill} style={{ background: accent }} />
          </div>
        </div>
      )}
    </div>
  )
}


// --
// EXPLORE MODAL - full-viewport scrollytelling
// --

/**
 * ExploreModal
 * Props:
 *   open       {boolean}  - controlled by Products
 *   origin     {object}   - { x, y } pixel coords of the trigger button
 *                          > clip-path circle expands from this point
 *   initialTab {string}   - which module tab to open on ('media'|'jobs'|'finance')
 *   onClose    {function} - closes the modal
 *
 * FEATURES
 * --
 * > Paged step navigation: ONE wheel tick or swipe = ONE step change.
 *   Both the left StepPane and right MockupPanel transition together,
 *   driven by the same panelPhase exit/enter cycle.
 * > Module tabs: switch between Media / Job Costing / Finance inside the
 *   modal - resets to step 0 with a clean transition.
 * > Keyboard: ← > to step, Escape to close, Tab cycles focusable elements
 * > Click-to-jump: clicking any rail item or dot jumps to that step
 * > Progress bar: thin accent line at top grows with step progress
 * > Scan line: fires on panel exit transition
 * > Panel transition: exit (slide + fade) > update data > enter
 *
 * TIMING
 * > Modal open/close: 420ms clip-path - match in Products.module.css .modal_opening
 * > Panel transition: 200ms exit, 600ms settle - adjust in changeStep() below
 * > Module switch transition: same as panel - 200ms exit, 600ms settle
 * > Wheel/swipe COOLDOWN: 700ms in the wheel/touch effects below
 * > Wheel SENSITIVITY: 12px deltaY threshold - raise/lower to taste
 * > Swipe DISTANCE: 50px threshold - minimum vertical swipe to page
 */
function ExploreModal({ open, origin, initialTab = 'media', onClose, onDemoClick }) {
  // Four pieces of STATE drive the modal. Each useState returns [value, setter];
  // changing any of them re-renders the modal.
  const [phase,       setPhase]       = useState('closed') // 'closed'|'opening'|'open'|'closing'
  const [activeTab,   setActiveTab]   = useState(initialTab) // which module tab is showing
  const [step,        setStep]        = useState(0) // current walkthrough step index
  const [panelPhase,  setPanelPhase]  = useState('idle') // 'idle'|'exit'|'enter' for the panel swap
  // REFS for things that shouldn't trigger re-renders when they change:
  const closeRef     = useRef() // the close button (to focus it on open)
  const timersRef    = useRef([]) // pending setTimeout ids to cancel
  const modalRef     = useRef() // the modal root element (for listeners/focus trap)
  const wheelLockRef = useRef(false) // "is a transition in progress?" input gate

  // ≤900px the modal body is a single native scroll (see Products.module.css) -
  // so swipe-to-page is disabled there (it would fight the scroll) and step
  // navigation is via the dots + PREV/NEXT instead.
  const isMobile = useIsMobile()

  // Derive product + accent from the internal activeTab
  // These are DERIVED values recomputed each render from state - no extra hooks
  // needed since they're cheap and always follow activeTab.
  const product = PRODUCTS[activeTab]
  const steps   = product?.steps ?? [] // ?? [] gives a safe empty array fallback
  const accent  = product?.moduleAccent ?? '#ff6428'

  // Display name shown in top bar and intro
  const displayName = product?.displayName ?? ''

  // Progress bar width - 0% at step 0, 100% at last step
  // Ternary guards against a single-step module (would divide by zero).
  const progressPct = steps.length > 1
    ? `${(step / (steps.length - 1)) * 100}%`
    : '0%'

  // -- Modal lifecycle --
  // wasOpenRef tracks whether the modal has EVER been opened, so on first mount
  // (open=false, never opened) we don't run the closing animation.
  const wasOpenRef = useRef(false)
  // This effect reacts to the `open` prop flipping. Opening: reset tab/step and
  // run the opening>open transition. Closing: run closing>closed. Each branch
  // returns a cleanup that cancels its timeout (important if `open` flips again
  // mid-transition). Page scroll is locked separately, below.
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      setActiveTab(initialTab)
      setStep(0)
      setPhase('opening')
      const t = setTimeout(() => setPhase('open'), 420)
      return () => clearTimeout(t)
    } else {
      if (!wasOpenRef.current) return // initial mount - never opened, stay closed
      setPhase('closing')
      const t = setTimeout(() => setPhase('closed'), 420)
      return () => clearTimeout(t)
    }
  }, [open, initialTab]) // re-run when the open flag or requested tab changes

  // Page-scroll lock. Keyed to `phase` so it spans the exit animation, and
  // reference-counted so that REQUEST A DEMO - which closes this modal and
  // opens DemoModal in the same tick - can't have this modal's 420ms exit
  // restore scrolling underneath the demo form. See useScrollLock.
  useScrollLock(phase !== 'closed')

  // Focus close button on open (accessibility)
  // Separate effect keyed to `phase`: once fully open, move keyboard focus to the
  // close button so keyboard/screen-reader users start inside the dialog.
  useEffect(() => { if (phase === 'open') closeRef.current?.focus() }, [phase])

  // -- Module switching --
  // Switching modules runs the same exit/enter transition as changeStep,
  // then resets step to 0 and swaps the product data.
  // useCallback so this function keeps a stable identity between renders (it's
  // passed to child buttons and listed in effect deps). Recreated only when
  // activeTab changes (its dependency).
  const changeModule = useCallback((tab) => {
    if (tab === activeTab) return // clicking the current tab does nothing
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
    wheelLockRef.current = true
    setPanelPhase('exit')
    timersRef.current.push(setTimeout(() => {
      setActiveTab(tab)
      setStep(0)
      setPanelPhase('enter')
    }, 200))
    timersRef.current.push(setTimeout(() => {
      setPanelPhase('idle')
      wheelLockRef.current = false
    }, 600))
  }, [activeTab])

  // -- Step transition --
  // Drives BOTH the left StepPane and the right MockupPanel via the shared
  // `panelPhase` value (exit > data updates > enter > idle).
  // > Panel exits (200ms), data updates, panel enters, settles at 600ms
  // > Adjust the two setTimeout values to change panel swap speed
  // changeStep(next): validated step change with the same exit/enter panel dance.
  // Guards reject out-of-range or no-op targets. Recreated when step or step count
  // changes (its deps).
  const changeStep = useCallback((next) => {
    if (next < 0 || next >= steps.length || next === step) return
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
    setPanelPhase('exit')
    timersRef.current.push(setTimeout(() => {
      setStep(next)
      setPanelPhase('enter')
    }, 200)) /* > exit duration */
    timersRef.current.push(setTimeout(() => setPanelPhase('idle'), 600)) /* > settle */
  }, [step, steps.length])

  // -- Keyboard navigation --
  // > ArrowRight / ArrowLeft step through steps
  // > Escape closes the modal
  // (lives below changeStep - its dep array reads the binding during render)
  // Keyboard effect: attach a global keydown listener while open. Arrow keys step,
  // Escape closes, and Tab is trapped inside the modal. Deps include everything
  // the handler reads (open/step/steps.length/onClose/changeStep) so the closure
  // always sees fresh values.
  useEffect(() => {
    if (!open) return
    const h = (e) => {
      if (e.key === 'Escape')     { onClose(); return }
      if (e.key === 'ArrowRight') { changeStep(Math.min(step + 1, steps.length - 1)); return }
      if (e.key === 'ArrowLeft')  { changeStep(Math.max(step - 1, 0)); return }
      // Focus trap - keep Tab cycling inside the walkthrough
      if (e.key === 'Tab' && modalRef.current) {
        // Collect all focusable elements inside the modal, then wrap focus from
        // last>first (Tab) and first>last (Shift+Tab) so keyboard focus can't
        // escape the dialog - standard accessible-modal behaviour.
        const focusables = modalRef.current.querySelectorAll(
          'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
        )
        if (!focusables.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus()
        }
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, step, steps.length, onClose, changeStep])

  // -- Wheel paging - ONE scroll tick = ONE step --
  // preventDefault stops any native scroll; deltaY sign picks direction.
  // wheelLockRef gates further input until the step transition has settled,
  // so a long continuous scroll doesn't blow through multiple steps.
  useEffect(() => {
    if (phase !== 'opening' && phase !== 'open') return
    const el = modalRef.current
    if (!el) return

    // The right column is the ONE place inside the modal that scrolls natively:
    // on a short viewport the mockup panel plus the CTA strip are taller than it
    // is, and paging can't reach them. So a wheel tick that starts in there and
    // still has room to travel is left alone - everywhere else, it pages.
    const scrollsItself = (target, dir) => {
      const col = target?.closest?.(`.${styles.modalRight}`)
      if (!col) return false
      const room = col.scrollHeight - col.clientHeight
      if (room <= 1) return false
      return dir > 0 ? col.scrollTop < room - 1 : col.scrollTop > 1
    }

    const onWheel = (e) => {
      if (scrollsItself(e.target, e.deltaY > 0 ? 1 : -1)) return // let it scroll
      e.preventDefault() // stop the page/native scroll; we translate wheel > paging
      if (wheelLockRef.current) return // a transition is mid-flight; ignore input
      if (Math.abs(e.deltaY) < 12) return /* > ignore tiny trackpad jitter */

      const dir  = e.deltaY > 0 ? 1 : -1 // down = forward, up = back
      const next = step + dir
      if (next < 0 || next >= steps.length) return /* at an edge - no lock, no-op */

      wheelLockRef.current = true // lock until the cooldown below releases it
      changeStep(next)
      timersRef.current.push(setTimeout(() => { wheelLockRef.current = false }, 700)) /* > cooldown */
    }

    // { passive: false } is REQUIRED so preventDefault() actually works - passive
    // listeners aren't allowed to cancel scrolling.
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [phase, step, steps.length, changeStep])

  // -- Touch paging - ONE vertical swipe = ONE step --
  // Desktop tree only (touch laptops / tablets above 900px). ≤900px the mobile
  // pager owns gestures: useStepPager does axis-locked HORIZONTAL paging and
  // leaves vertical drags to native scrolling.
  useEffect(() => {
    if (phase !== 'opening' && phase !== 'open') return
    const el = modalRef.current
    if (!el) return

    let startY = null
    const onTouchStart = (e) => { startY = e.touches[0]?.clientY ?? null }
    const onTouchEnd = (e) => {
      if (startY === null || wheelLockRef.current) return
      const endY = e.changedTouches[0]?.clientY ?? startY
      const deltaY = startY - endY
      startY = null
      if (Math.abs(deltaY) < 50) return /* > swipe distance threshold */

      const dir  = deltaY > 0 ? 1 : -1
      const next = step + dir
      if (next < 0 || next >= steps.length) return

      wheelLockRef.current = true
      changeStep(next)
      timersRef.current.push(setTimeout(() => { wheelLockRef.current = false }, 700)) /* > cooldown */
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchend', onTouchEnd)
    }
  }, [phase, step, steps.length, changeStep])

  // Cleanup timers - clears any pending timeouts when the modal unmounts.
  useEffect(() => () => timersRef.current.forEach(clearTimeout), [])

  // EARLY RETURN: when fully closed, render nothing at all (the modal leaves the
  // DOM). This is why <ExploreModal> can always be mounted but cost nothing when
  // shut. All hooks above run every render; the early return must come AFTER them
  // (hooks can't be called conditionally).
  if (phase === 'closed') return null

  // Clip-path origin from button position
  // Convert the trigger button's pixel coords into viewport percentages so the
  // CSS clip-path circle grows out FROM the button. Ternary falls back to centre.
  const ox = origin ? `${((origin.x / window.innerWidth)  * 100).toFixed(1)}%` : '50%'
  const oy = origin ? `${((origin.y / window.innerHeight) * 100).toFixed(1)}%` : '50%'

  // The float cards for the current step (or none).
  const cards = steps[step]?.floatCards ?? []

  // The modal root sets BOTH --neosys-color-accent-primary and --neosys-color-module-accent to the active module
  // colour. --neosys-color-module-accent matters because the modal portals to <body>, escaping
  // the section's --neosys-color-module-accent; without it the ScanLine's var(--neosys-color-module-accent)
  // falls back to the @property initial-value (#ff6428) and the sweep renders
  // orange for every module instead of the module accent (media>orange,
  // jobs>blue, finance>green).
  return (
    <div
      ref={modalRef}
      className={`${styles.modal} ${styles[`modal_${phase}`]}`}
      style={{ '--neosys-modal-origin-x': ox, '--neosys-modal-origin-y': oy, '--neosys-color-accent-primary': accent, '--neosys-color-module-accent': accent }}
      role="dialog" aria-modal="true" aria-label={`${displayName} walkthrough`}
    >

      {/* ≤900px the walkthrough is a full-screen pager - one step fills exactly
          one phone screen and nothing scrolls. ExploreModalMobile is pure
          presentation; every piece of state above stays here and is passed down,
          so there is only ever one walkthrough state machine. */}
      {isMobile ? (
        <ExploreModalMobile
          displayName={displayName}
          product={product}
          steps={steps}
          step={step}
          activeTab={activeTab}
          accent={accent}
          onChangeStep={changeStep}
          onChangeModule={changeModule}
          onClose={onClose}
          onDemoClick={onDemoClick}
          closeRef={closeRef}
        />
      ) : (
        <>

      {/* -- PROGRESS BAR --
          Thin accent line growing across the top of the modal.
          > Transition speed: change 0.4s in Products.module.css .progressFill
          > Height: change .progressBar { height } in Products.module.css
      */}
      <div className={styles.progressBar} aria-hidden="true">
        <div className={styles.progressFill} style={{ width: progressPct, background: accent }} />
      </div>

      {/* -- TOP SYSTEM BAR --
          badge | MODULE TABS || step dots || counter + close
          > BADGE TEXT:    change 'INTERACTIVE WALKTHROUGH' below
          > MODULE TABS:   driven by TABS + TAB_LABELS from productsData.js
          > DOTS:          auto-generated from steps.length
          > CLOSE BUTTON:  change '✕ CLOSE' below
          > KEYBOARD HINT: shows ← > hint; hide via .kbHint in CSS
      */}
      <header className={styles.modalBar}>
        <div className={styles.modalBarL}>
          {/* > BADGE TEXT: change here */}
          <span className={styles.modalBadge}>INTERACTIVE WALKTHROUGH</span>
          {/* -- Module tab switcher --
              Clicking a tab runs a step-exit transition then resets to step 0.
              > TAB LABELS + ORDER: productsData.js  TABS + TAB_LABELS
              > ACTIVE STYLE:       .modalModuleTab + .modalModuleTabActive in CSS
          */}
          <nav className={styles.modalModuleTabs} aria-label="Switch module">
            {/* One button per module tab. The active tab gets an extra class and a
                --neosys-color-tab-accent CSS var (ternary > {} when inactive). TAB_LABELS[tab]
                looks up the human label for the tab id. */}
            {TABS.map(tab => (
              <button
                key={tab}
                className={`${styles.modalModuleTab} ${activeTab === tab ? styles.modalModuleTabActive : ''}`}
                onClick={() => changeModule(tab)}
                aria-pressed={activeTab === tab}
                style={activeTab === tab ? { '--neosys-color-tab-accent': accent } : {}}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </nav>
        </div>

        {/* Progress: one clickable dot per step. Desktop only - ≤900px this
            whole tree is replaced by ExploreModalMobile, which has its own
            progress bar and "n OF m" counter. */}
        <div className={styles.modalDots} role="group" aria-label="Steps">
          {/* One dot per step. `_` ignores the step object; we only need index i.
              Clicking a dot jumps to that step. The active dot gets modalDotOn. */}
          {steps.map((_, i) => (
            <button key={i}
              className={`${styles.modalDot} ${step === i ? styles.modalDotOn : ''}`}
              onClick={() => changeStep(i)}
              // See StepRailItem: progress dots, not tabs.
              aria-current={step === i ? 'step' : undefined}
              aria-label={`Step ${i + 1} of ${steps.length}`}
            />
          ))}
        </div>

        <div className={styles.modalBarR}>
          {/* Keyboard hint */}
          <span className={styles.kbHint} aria-hidden="true">← → to navigate</span>
          {/* aria-live="polite" makes screen readers announce the counter when it
              changes. padStart(2,'0') zero-pads numbers > "03 / 07". */}
          <span className={styles.modalCount} aria-live="polite" aria-atomic="true">
            {String(step + 1).padStart(2,'0')} / {String(steps.length).padStart(2,'0')}
          </span>
          {/* > CLOSE BUTTON TEXT: change '✕ CLOSE' here */}
          <button ref={closeRef} className={styles.modalCloseBtn}
            onClick={onClose} aria-label="Close walkthrough">
            ✕ CLOSE
          </button>
        </div>
      </header>


      {/* -- MODAL BODY -- */}
      <div className={styles.modalBody}>

        {/* -- LEFT: paged step navigator --
            .stepRail - always-visible compact stepper (bullets + headlines)
            .stepPane - the active step's full content, pages in sync with
                        the right MockupPanel via panelPhase
            Wheel/swipe on the modal pages step ±1 - see effects above.
        */}
        <aside className={styles.modalLeft}>

          {/* Module intro -- */}
          {/* > EYEBROW: change 'HOW IT WORKS' below */}
          {/* > TITLE:   driven by displayName */}
          {/* > DESC:    driven by product.desc from productsData.js */}
          <div className={styles.modalIntro}>
            <p className={styles.modalIntroEyebrow}>HOW IT WORKS</p>
            <h2 className={styles.modalIntroTitle}>{displayName}</h2>
            <p className={styles.modalIntroDesc}>{product?.desc}</p>
          </div>

          {/* Stage: rail (all steps, always visible) + pane (active step only) */}
          {/* > ADD/REMOVE/EDIT STEPS: productsData.js PRODUCTS[key].steps[] */}
          <div className={styles.stepStage}>
            <div className={styles.stepRail} role="group" aria-label="Steps">
              {/* Render every step as a compact rail item. Each receives computed
                  boolean props: isActive (this is the current step) and isDone
                  (already passed). onClick={changeStep} lets a click jump to it. */}
              {steps.map((s, i) => (
                <StepRailItem
                  key={i}
                  step={s}
                  index={i}
                  isActive={step === i}
                  isDone={i < step}
                  onClick={changeStep}
                  accent={accent}
                  total={steps.length}
                />
              ))}
            </div>
            {/* Only the CURRENT step's full pane is rendered (steps[step]). phase
                is passed so it can transition in sync with the right-hand panel. */}
            <StepPane step={steps[step]} accent={accent} phase={panelPhase} />
          </div>

          {/* Prev / Next nav -- */}
          {/* > On last step NEXT becomes REQUEST DEMO link */}
          {/* > CTA HREF + TEXT: change href and 'REQUEST DEMO >' below */}
          <div className={styles.modalNav}>
            <button
              className={styles.navBtn}
              onClick={() => changeStep(Math.max(0, step - 1))}
              disabled={step === 0}
              aria-label="Previous step"
            ><Chevron dir="left" />PREV</button>

            {/* Ternary: on any step but the last, show NEXT (advance a step); on
                the last step, swap it for the REQUEST DEMO call-to-action. */}
            {step < steps.length - 1
              ? <button
                  className={`${styles.navBtn} ${styles.navNext}`}
                  onClick={() => changeStep(step + 1)}
                  aria-label="Next step"
                >NEXT<Chevron /></button>
              /* > LAST STEP CTA - opens the in-app Request Demo modal */
              : <button
                  className={`${styles.navBtn} ${styles.navCTA}`}
                  onClick={() => { onClose(); onDemoClick?.() }}
                >REQUEST DEMO<Chevron /></button>
            }
          </div>
        </aside>


        {/* -- RIGHT: sticky panel + float cards + CTA --
            Content driven by productsData.js PANEL_CONTENT[moduleId][step]
        */}
        <div className={styles.modalRight}>

          {/* Panel wrapper with exit/enter transition */}
          <div className={`${styles.panelWrap} ${styles[`panel_${panelPhase}`]}`}>
            {/* Scan line fires during panel exit */}
            <ScanLine active={panelPhase === 'exit'} />
            {/* > MockupPanel reads PANEL_CONTENT from productsData.js */}
            <MockupPanel
              moduleId={activeTab}
              activeStep={step}
              accent={accent}
            />
          </div>

          {/* Float cards -- */}
          {/* > EDIT: productsData.js PRODUCTS[key].steps[n].floatCards */}
          {/* > HIDE: set floatCards: [] on a step */}
          {/* > STAGGER: change 90ms multiplier below */}
          {/* Render the float-card row only if there are cards. Each card's key is
              its unique label; delay={i*90} staggers their entrance animation. */}
          {cards.length > 0 && (
            <div className={styles.floatRow}>
              {cards.map((c, i) => (
                <FloatCard key={c.label} card={c} accent={accent} delay={i * 90} />
              ))}
            </div>
          )}

          {/* CTA strip -- */}
          {/* > COPY TEXT: change <p> below */}
          {/* > PRIMARY HREF + TEXT: change href and 'REQUEST A DEMO' */}
          {/* > GHOST TEXT: change 'BACK TO OVERVIEW' */}
          <div className={styles.modalCTA}>
            <p className={styles.ctaCopy}>Ready to run your agency on NEOSYS?</p>
            <button
              className={styles.ctaPrimary}
              onClick={() => { onClose(); onDemoClick?.() }}>
              REQUEST A DEMO
            </button>
            <button className={styles.ctaGhost} onClick={onClose}>
              BACK TO OVERVIEW
            </button>
          </div>

        </div>
      </div>
        </>
      )}
    </div>
  )
}


// --
// PRODUCTS SECTION - page-level component (default export)
// --

/**
 * Products
 * > SECTION EYEBROW: change 'The Platform' below
 * > SECTION TITLE:   change 'INTEGRATED SOFTWARE FOR...' below
 * > TAB LABELS:      productsData.js  TAB_LABELS
 * > TAB ORDER:       productsData.js  TABS
 * > EXPLORE BUTTON:  search 'EXPLORE' below
 * > FEATURE GRID:    productsData.js  PRODUCTS[key].features[]
 */
export default function Products({ onDemoClick }) {
  // Local state for the SECTION (separate from the modal's own internal state):
  const [activeTab,   setActiveTab]   = useState('media') // selected module tab
  const [modalOpen,   setModalOpen]   = useState(false)   // is the Explore modal open?
  const [modalOrigin, setModalOrigin] = useState(null)    // {x,y} the modal expands from

  const { phase, run } = useModuleTransition() // our custom tab-transition state machine
  const ref            = useReveal()           // section scroll-in reveal
  // ≤900px the section goes minimal: no gears, no MockupPanel/float cards -
  // just tabs, description, features and the EXPLORE button. The Explore modal
  // keeps its walkthrough (opt-in, already stacks vertically at this width).
  const isMobile       = useIsMobile()
  // tabRefs is a ref holding a plain object (a map of tabId > button element),
  // populated by ref callbacks below. indRef points at the sliding underline.
  const tabRefs        = useRef({})
  const indRef         = useRef()
  const exploreRef     = useRef() // the "Explore" button, to measure its position

  const product = PRODUCTS[activeTab]
  const accent  = product?.moduleAccent ?? MODULE_ACCENTS[activeTab]

  // Call our custom hook to keep the underline glued to the active tab.
  useLiquidIndicator(activeTab, tabRefs, indRef)

  // Tab click - transition then update active module
  // run(...) plays the exit/flash/enter animation and swaps the tab at the flash
  // moment (the callback). Only fires if actually changing tabs.
  const onTabClick = useCallback((tab) => {
    if (tab !== activeTab) run(() => setActiveTab(tab))
  }, [activeTab, run])

  // Tab keyboard nav. role="tablist" is a PROMISE that arrow keys work - a
  // screen reader announces "MEDIA, tab, 1 of 3", and under the ARIA Authoring
  // Practices the user expects Arrow/Home/End to move between them. Until now
  // they did nothing, which is worse than plain buttons with no role at all,
  // because the role advertises an affordance that isn't there. 2026-09-19
  // audit §3.2.
  //
  // This is "automatic activation": moving focus also selects, which APG
  // recommends when switching panels is cheap. It reuses onTabClick, so an
  // arrow key plays the same flash transition a click does.
  const onTabKeyDown = useCallback((e) => {
    const i = TABS.indexOf(activeTab)
    // Arrows WRAP (last > first) per APG; Home/End jump to the ends.
    const next =
      e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length]
      : e.key === 'ArrowLeft' ? TABS[(i - 1 + TABS.length) % TABS.length]
      : e.key === 'Home' ? TABS[0]
      : e.key === 'End' ? TABS[TABS.length - 1]
      : null
    if (!next) return
    // preventDefault stops Home/End scrolling the page out from under the user.
    e.preventDefault()
    onTabClick(next)
    tabRefs.current[next]?.focus()
  }, [activeTab, onTabClick])

  // Explore button - capture origin for clip-path animation
  // Measures the button's centre and stores it, so the modal's clip-path circle
  // can grow out of the button, then opens the modal.
  const onExplore = useCallback(() => {
    if (exploreRef.current) {
      const r = exploreRef.current.getBoundingClientRect()
      setModalOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
    }
    setModalOpen(true)
  }, [])

  return (
    <>
      <section
        id="products"
        aria-labelledby="products-title"
        className={`${styles.products} reveal`}
        ref={ref}
        style={{ '--neosys-color-module-accent': accent }}
        data-phase={phase}
      >
        {/* Background decorative gears - edit ProductsGears.jsx (desktop only;
            not mounted on mobile so no SVG/SMIL machinery runs on phones). */}
        {!isMobile && (
          <Suspense fallback={null}>
            <ProductsGears activeTab={activeTab} />
          </Suspense>
        )}

        {/* -- SECTION HEADER --
            > EYEBROW + TITLE: edit PRODUCTS_HEADER in src/data/siteData.js
        */}
        <div className={styles.productsHeader}>
          <p className="section-eyebrow">{PRODUCTS_HEADER.eyebrow}</p>
          <h2 id="products-title" className="section-title">
            <TitleLines lines={PRODUCTS_HEADER.titleLines} />
          </h2>
        </div>

        {/* -- TAB BAR --
            > TAB LABELS + ORDER: productsData.js  TAB_LABELS + TABS
            > INDICATOR STYLE:    Products.module.css  .liquidInd
            > TAB PADDING/FONT:   Products.module.css  .tabBtn
        */}
        <div className={styles.tabBar} role="tablist" aria-label="Product modules">
          <div ref={indRef} className={styles.liquidInd} aria-hidden="true" />
          {TABS.map(tab => (
            <button key={tab}
              // Ref callback storing THIS button under its tab id, so
              // useLiquidIndicator can find and measure the active one.
              ref={el => { tabRefs.current[tab] = el }}
              id={`tab-${tab}`}
              className={`${styles.tabBtn} ${activeTab === tab ? styles.tabActive : ''}`}
              onClick={() => onTabClick(tab)}
              onKeyDown={onTabKeyDown}
              role="tab"
              aria-selected={activeTab === tab}
              aria-controls={`panel-${tab}`}
              // ROVING TABINDEX: only the selected tab is in the page's tab
              // order, so Tab moves past the whole group in one press and the
              // arrow keys above move WITHIN it. All three used to be tab
              // stops, which is the non-ARIA behaviour the role contradicts.
              tabIndex={activeTab === tab ? 0 : -1}
            ><span className={styles.tabLabel}>{TAB_LABELS[tab]}</span></button>
          ))}
        </div>

        {/* -- OVERVIEW: two-column grid --
            > COLUMN RATIO: Products.module.css  .overview { grid-template-columns }
            > GAP:          Products.module.css  .overview { gap }
            key={activeTab} forces re-animation on tab change
        */}
        {/* key={activeTab}: changing the key makes React treat this as a BRAND-NEW
            element and remount it, which re-runs its entrance animation on every
            tab switch. A neat trick: key isn't just for lists - changing it forces
            a fresh mount. */}
        <div
          id={`panel-${activeTab}`}
          className={`${styles.overview} ${phase !== 'idle' ? styles.overviewFade : ''}`}
          key={activeTab}
          role="tabpanel"
          // Names the panel after the tab that opened it, so a screen reader
          // moving into it announces "MEDIA, tab panel" rather than nothing.
          aria-labelledby={`tab-${activeTab}`}
        >

          {/* -- LEFT: description + features + explore button -- */}
          <div className={styles.overviewLeft}>

            {/* > MODULE EYEBROW: driven by product.displayName */}
            <p className={styles.overviewEyebrow}>{product?.displayName}</p>

            {/* > MODULE DESC: edit desc in productsData.js PRODUCTS[key] */}
            <p className={styles.overviewDesc}>{product?.desc}</p>

            {/* Feature grid --
                > EDIT: productsData.js PRODUCTS[key].features[]
                  { title, body, icon }  icon = SVG inner path, 24×24 feather
            */}
            <div className={styles.featRow}>
              <div className={styles.featGrid}>
                {/* (product?.features ?? []) safely defaults to [] so .map never
                    runs on undefined. One feature card per entry. */}
                {(product?.features ?? []).map((f, i) => (
                  <div key={i} className={styles.featItem}>
                    <div className={styles.featIcon}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
                        dangerouslySetInnerHTML={{ __html: f.icon }} aria-hidden="true" />
                    </div>
                    <div>
                      <div className={styles.featTitle}>{f.title}</div>
                      <div className={styles.featBody}>{f.body}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* > EXPLORE BUTTON TEXT: change 'EXPLORE' prefix below
                Sits in the LEFT column, directly under the feature cards. */}
            <button ref={exploreRef} className={styles.exploreBtn} onClick={onExplore}>
              <span>EXPLORE {TAB_LABELS[activeTab]}</span>
              <Chevron className={styles.exploreArrow} />
            </button>
          </div>

          {/* -- RIGHT: MockupPanel (step 0) + float cards --
              Desktop-only moment - on mobile the graphics live in the modal, so
              the whole right column is dropped rather than rendered empty. */}
          {!isMobile && (
            <div className={styles.overviewRight}>
              <ScanLine active={phase === 'flash'} />
              {/* Pinned data cards over the mockup - the hero's AdCard, reused.
                  Here they aren't cursor-revealed: `pinned` turns off the hidden
                  resting state and .pinnedAd staggers them in. The key includes
                  activeTab so switching module REMOUNTS them, which replays the
                  entry animation in step with the panel's flash - that's the
                  whole timing mechanism, no extra state needed. */}
              {(product?.adCards ?? []).map((c, i) => (
                <AdCard
                  key={`${activeTab}-${c.title}`}
                  pinned
                  className={styles.pinnedAd}
                  style={{ ...c.at, animationDelay: `${420 + i * 160}ms` }}
                  title={c.title}
                  body={c.body}
                  strong={c.strong}
                />
              ))}
              <div className={styles.overviewMockup}>
                {/* Overview always shows step 0 */}
                <MockupPanel moduleId={activeTab} activeStep={0} accent={accent} />
              </div>
              {/* Optional chaining all the way down: product?.steps?.[0]?.floatCards
                  won't throw if any link is missing; ?? [] then guarantees an array
                  so .length is safe. Render the row only if there are cards. */}
              {(product?.steps?.[0]?.floatCards ?? []).length > 0 && (
                <div className={styles.overviewFloats}>
                  {product.steps[0].floatCards.map((c, i) => (
                    <FloatCard key={c.label} card={c} accent={accent} delay={i * 80} />
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </section>

      {/* ExploreModal - portals outside the section */}
      {/* Always mounted, but renders null unless open (see its early return). We
          pass the open flag, the click origin, which tab to start on, a close
          callback, and forward onDemoClick so its CTA can open the demo modal. */}
      <ExploreModal
        open={modalOpen}
        origin={modalOrigin}
        initialTab={activeTab}
        onClose={() => setModalOpen(false)}
        onDemoClick={onDemoClick}
      />
    </>
  )
}
