/**
 * MockupPanel.jsx
 * --
 * Props:
 *   moduleId   {string}  'media' | 'jobs' | 'finance'
 *   activeStep {number}  0-based index into PANEL_CONTENT[moduleId]
 *   accent     {string}  hex colour driven by the active module
 *
 * Panel data now lives in productsData.js > PANEL_CONTENT.
 * Sub-components (BarChart, ProgressRing, Pipeline, TableRow) are unchanged -
 * only the data source moved.
 *
 * PANEL ANATOMY (top > bottom)
 * --
 *   Window chrome  - dots + panel title + LIVE pulse
 *   Subtitle bar   - subtitle text + module tag
 *   Top row        - bar chart OR pipeline  +  progress ring
 *   Data table     - RECORD | DETAIL | STATUS | VALUE
 *   System footer  - system name + module + timestamp
 *
 * WHERE TO EDIT
 * --
 * > ALL PANEL DATA     > productsData.js  PANEL_CONTENT[module][stepIndex]
 * > COLUMN HEADERS     > search 'RECORD' in JSX below
 * > FOOTER TEXT        > search 'NEOSYS v4.1' in JSX below
 * > BADGE COLOURS      > MockupPanel.module.css  badge colour section
 * > CHART HEIGHT       > MockupPanel.module.css  .chartBars { height }
 * > RING SIZE          > MockupPanel.module.css  + ProgressRing SVG viewBox
 * --
 */

import { useEffect, useState } from 'react'
import { hexToRgbString } from '../utils/color'
import PanelVideo from './PanelVideo'
import { PANEL_CONTENT, PRODUCTS, getPanelVideo } from './productsData'
import styles from './MockupPanel.module.css'

// -- Bar chart --
// > Data: PANEL_CONTENT[module][step].chart.bars  - Array<{ label, value }>
// > Values are relative ratios; tallest bar = 100% height.
// > Animation: bars grow from 0 on every change via useEffect.
// > Stagger delay per bar: adjust 55ms multiplier below.
function BarChart({ bars, accent, label }) {
  // `ready` gates the grow-from-zero animation. It flips false>true shortly after
  // the bars change, so CSS transitions the heights up from 0.
  const [ready, setReady] = useState(false)
  // Effect keyed to `bars`: whenever the data changes, reset to 0, then after a
  // 60ms tick set ready=true so the bars animate to their real heights. The tiny
  // delay ensures the browser paints the 0% state first (so there's something to
  // transition FROM). Cleanup cancels the timer if bars change again quickly.
  useEffect(() => {
    setReady(false)
    const t = setTimeout(() => setReady(true), 60)
    return () => clearTimeout(t)
  }, [bars])
  // Tallest bar's value > used to scale all bars to a 0–100% height ratio.
  const max = Math.max(...bars.map(b => b.value)) || 1 // all-zero bars: avoid /0
  return (
    <div className={styles.chartWrap}>
      {/* > Chart label - edit chart.label in PANEL_CONTENT */}
      <div className={styles.chartLabel}>{label}</div>
      <div className={styles.chartBars}>
        {bars.map((bar, i) => (
          <div key={i} className={styles.barCol}>
            <div className={styles.barTrack}>
              {/* Height is a ternary: real percentage when `ready`, else 0%. CSS
                  transitions between them; transitionDelay staggers each bar. */}
              <div className={styles.barFill} style={{
                height: ready ? `${(bar.value / max) * 100}%` : '0%',
                background: accent,
                transitionDelay: `${i * 55}ms`, /* > stagger speed */
              }} />
            </div>
            {/* > Bar tick label - edit bar.label in PANEL_CONTENT */}
            <span className={styles.barTick}>{bar.label}</span>
          </div>
        ))}
      </div>
      {/* 4 decorative grid lines - increase array length for more */}
      {/* Map over a literal [0,1,2,3] just to render four identical lines. */}
      <div className={styles.chartGrid}>
        {[0,1,2,3].map(l => <div key={l} className={styles.gridLine} />)}
      </div>
    </div>
  )
}

// -- Progress ring --
// > Data: PANEL_CONTENT[module][step].ring  - { value, label, isText }
// > isText:true  > ring fully filled, value displayed as literal text
// > isText:false > arc fills proportionally to value (0–100)
// > Animation speed: adjust 80ms timeout below
// `isText = false` is a DEFAULT PARAMETER: if the caller doesn't pass an `isText`
// prop, it defaults to false. React props that are omitted arrive as `undefined`,
// and a default parameter substitutes the fallback - cleaner than checking inside.
function ProgressRing({ value, label, accent, isText = false }) {
  // SVG stroke trick for a "filling" ring: draw a circle whose dashed outline is
  // exactly one full circumference long, then hide part of it with dashoffset.
  //   r    = radius in SVG units
  //   circ = the circle's circumference (2·π·r). This is the length of ONE full
  //          loop, so a strokeDasharray of `circ` makes the dash exactly wrap once.
  const r = 28, circ = 2 * Math.PI * r
  // `offset` = how much of that dash to HIDE. Starting at `circ` hides the whole
  // ring (arc looks empty); animating toward 0 reveals the whole ring (full).
  // useState because this value changes over time and must trigger a re-render.
  const [offset, setOffset] = useState(circ)
  // Effect keyed to [value, circ, isText]: whenever any of those change, wait 80ms
  // (so the browser paints the empty state first, giving the CSS transition a
  // FROM value) then set the target offset. The math `circ * (1 - value/100)`
  // converts a 0–100 percentage into a hidden-length: value=100 > offset 0 (full
  // ring), value=0 > offset circ (empty). isText panels always fill fully (0).
  // Cleanup clears the timer if the props change again before it fires.
  useEffect(() => {
    const t = setTimeout(() => setOffset(isText ? 0 : circ * (1 - value / 100)), 80)
    return () => clearTimeout(t)
  }, [value, circ, isText])
  return (
    <div className={styles.ringWrap}>
      {/* React renders SVG just like HTML - same JSX, camelCased attributes
          (strokeWidth, strokeDasharray) instead of the hyphenated SVG names. */}
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
        {/* Track - faint grey ring that's always fully drawn (the "empty" backdrop) */}
        <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4"/>
        {/* Active arc - the accent-coloured portion. strokeDashoffset is the
            animated `offset` (or 0 for isText). rotate(-90) starts the fill at the
            top (12 o'clock) instead of 3 o'clock. The inline `transition` is what
            actually animates offset changes smoothly over 0.85s. */}
        <circle cx="36" cy="36" r={r} fill="none" stroke={accent} strokeWidth="4"
          strokeDasharray={circ} strokeDashoffset={isText ? 0 : offset}
          strokeLinecap="round" transform="rotate(-90 36 36)"
          style={{ transition: 'stroke-dashoffset 0.85s cubic-bezier(0.4,0,0.2,1)' }}/>
        {/* Centre value. fontSize is a ternary: strings longer than 3 chars (e.g.
            "1.2k") shrink to 8 so they fit; short ones stay 12. The label itself
            is another ternary - raw text for isText panels, else "NN%". */}
        <text x="36" y="40" textAnchor="middle" fill={accent}
          fontSize={String(value).length > 3 ? '8' : '12'}
          fontFamily="var(--neosys-font-family-display,monospace)" letterSpacing="0.03em">
          {isText ? value : `${value}%`}
        </text>
      </svg>
      {/* > Ring label - edit ring.label in PANEL_CONTENT */}
      <span className={styles.ringLabel}>{label}</span>
    </div>
  )
}

// -- Pipeline --
// > Data: PANEL_CONTENT[module][step].pipeline.steps - Array<{ label, done }>
// > done:true  > filled accent node + checkmark + coloured connector
// > done:false > empty grey node
// `{ steps: pSteps }` is destructuring WITH RENAMING: read the `steps` prop but
// call it `pSteps` locally (avoids shadowing/confusion with other "steps" names).
function Pipeline({ steps: pSteps, accent }) {
  return (
    <div className={styles.pipeline}>
      {/* Render one node per step. `.map` turns the data array into an array of
          JSX elements - React's standard way to render a list. `key={i}` lets
          React track each item across re-renders (index is fine here: the list
          never reorders). `(s, i) =>` gives us the step object and its position. */}
      {pSteps.map((s, i) => (
        // Template-literal className: always apply `pipeStep`, and ADD `pipeDone`
        // only when this step is done (else an empty string adds nothing).
        <div key={i} className={`${styles.pipeStep} ${s.done ? styles.pipeDone : ''}`}>
          {/* Inline style is a ternary too: done nodes get filled with accent,
              pending nodes get `{}` (no overrides > CSS default grey applies). */}
          <div className={styles.pipeNode}
            style={s.done ? { borderColor: accent, background: accent } : {}}>
            {/* `s.done && (...)` is CONDITIONAL RENDER: if done is false the whole
                expression is false and React renders nothing; if true it renders
                the checkmark SVG. Common React idiom for "show X only when Y". */}
            {s.done && (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <polyline points="2,5 4,8 8,2" fill="none" stroke="#000"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </div>
          {/* Connector line between nodes. The guard `i < pSteps.length - 1` skips
              the connector after the LAST node (nothing to connect to). */}
          {i < pSteps.length - 1 && (
            <div className={styles.pipeConnector}
              style={s.done ? { background: accent } : {}}/>
          )}
          {/* > Stage label - edit pipeline.steps[n].label in PANEL_CONTENT */}
          <span className={styles.pipeLabel}>{s.label}</span>
        </div>
      ))}
    </div>
  )
}

// -- Table row --
// > status string > CSS class: spaces/dashes > underscores
//   e.g. status:'in review' > class:'badge_in_review'
// > Add new badge colours in MockupPanel.module.css
function TableRow({ row, accent, index }) {
  // COMPUTED CLASS NAME: build a CSS-module class name from the status string at
  // runtime. `.replace(/[\s\/\-&]/g, '_')` swaps spaces, slashes, dashes and
  // ampersands for underscores so 'in review' > 'badge_in_review', which must
  // match a `.badge_in_review` class in MockupPanel.module.css. This is how you
  // pick a CSS-module class DYNAMICALLY (styles[key]) rather than by literal name.
  const badgeKey = `badge_${row.status.replace(/[\s\/\-&]/g, '_')}`
  return (
    // animationDelay staggers each row's entrance: row 0 = 0ms, row 1 = 70ms, …
    // so they cascade in instead of appearing all at once.
    <div className={styles.tableRow} style={{ animationDelay: `${index * 70}ms` }}>
      <div className={styles.rowDot} style={{ background: accent }}/>
      {/* > name / meta / status / value - edit rows[n] in PANEL_CONTENT */}
      <span className={styles.rowName}>{row.name}</span>
      <span className={styles.rowMeta}>{row.meta}</span>
      {/* `styles[badgeKey] ?? ''` - look up the computed class; `?? ''` (nullish
          coalescing) supplies an empty string if that class doesn't exist, so an
          unknown status simply gets no colour instead of "undefined" in the class. */}
      <span className={`${styles.rowBadge} ${styles[badgeKey] ?? ''}`}>{row.status}</span>
      <span className={styles.rowValue}>{row.value}</span>
    </div>
  )
}


// -- Main component --
// All three props have DEFAULT VALUES, so <MockupPanel /> renders a valid media
// panel even with no props - handy while developing in isolation.
export default function MockupPanel({ moduleId = 'media', activeStep = 0, accent = '#ff6428' }) {
  // Look up this module's array of panels. `?? PANEL_CONTENT.media` falls back to
  // media if an unknown moduleId is passed, so we never index into undefined.
  const panels  = PANEL_CONTENT[moduleId] ?? PANEL_CONTENT.media
  // Pick the panel for the active step. `Math.min(activeStep, panels.length - 1)`
  // CLAMPS the index so an out-of-range step can't overshoot the array; the final
  // `?? panels[0]` is a last-resort guard against an empty/missing slot.
  const content = panels[Math.min(activeStep, panels.length - 1)] ?? panels[0]
  // `visible` drives a CSS fade-in class. useState because it changes after mount
  // and each step switch, and we want React to re-render when it flips.
  const [visible, setVisible] = useState(false)

  // Effect keyed to [moduleId, activeStep]: on every module/step change, reset to
  // hidden, then after 40ms set visible=true so the panel re-fades in (the delay
  // lets the browser paint the hidden state first, giving the CSS transition a
  // starting point). Cleanup cancels a pending timer if the props change again.
  useEffect(() => {
    setVisible(false)
    const t = setTimeout(() => setVisible(true), 40)
    return () => clearTimeout(t)
  }, [moduleId, activeStep])

  // > FOOTER TIMESTAMP locale - change 'en-AE' for your region
  const now = new Date().toLocaleTimeString('en-AE', { hour: '2-digit', minute: '2-digit' })

  // > FOOTER MODULE LABEL - the module's displayName from productsData.js,
  //   upper-cased (same media fallback as the panel lookup above).
  const moduleLabel = (PRODUCTS[moduleId] ?? PRODUCTS.media).displayName.toUpperCase()

  // Real footage replaces the whole drawn panel when productsData sets one (see
  // getPanelVideo). Placed after every hook so the hook order never changes.
  const video = getPanelVideo(moduleId, activeStep)
  if (video) return <PanelVideo video={video} label={content.title} />

  return (
    // Root className is `panel`, plus `panelVisible` only when visible (the fade-in
    // target class). The inline `style` sets two CSS CUSTOM PROPERTIES scoped to
    // this element: `--neosys-color-accent-primary` (hex, used directly) and `--neosys-color-accent-primary-rgb` (the same
    // colour as "r, g, b" so child CSS can do rgba(var(--neosys-color-accent-primary-rgb), 0.2)).
    // hexToRgbString converts '#ff6428' > '255, 100, 40' for that second token.
    <div className={`${styles.panel} ${visible ? styles.panelVisible : ''}`}
      style={{ '--neosys-color-accent-primary': accent, '--neosys-color-accent-primary-rgb': hexToRgbString(accent) }}>

      {/* -- WINDOW CHROME --
          > PANEL TITLE: edit title in PANEL_CONTENT[module][step]
          > 'LIVE' text: change below if needed
      */}
      <div className={styles.chrome}>
        <div className={styles.chromeDots}>
          <span className={styles.dot} data-color="red"/>
          <span className={styles.dot} data-color="yellow"/>
          <span className={styles.dot} data-color="green"/>
        </div>
        <span className={styles.chromeTitle}>{content.title}</span>
        <div className={styles.chromeLive}>
          <span className={styles.livePulse}/>
          LIVE
        </div>
      </div>

      {/* -- SUBTITLE BAR --
          > SUBTITLE: edit subtitle in PANEL_CONTENT[module][step]
          > MODULE TAG: driven by moduleLabel above
      */}
      <div className={styles.subtitleBar}>
        <span className={styles.subtitleText}>{content.subtitle}</span>
        <span className={styles.moduleTag}>{moduleLabel}</span>
      </div>

      {/* -- TOP ROW: chart OR pipeline  +  ring --
          > chart    present > renders BarChart
          > pipeline present > renders Pipeline
          > ring always rendered; config in PANEL_CONTENT[module][step].ring
      */}
      <div className={styles.topRow}>
        <div className={styles.topLeft}>
          {/* Each panel supplies EITHER a chart or a pipeline (never both). The
              `content.chart && (...)` renders the BarChart only when chart data
              exists; the mirror check below does the same for a pipeline. Props
              (bars/accent/label) are passed down for the child to render. */}
          {content.chart && (
            <BarChart bars={content.chart.bars} accent={accent} label={content.chart.label}/>
          )}
          {content.pipeline && (
            <div className={styles.pipelineBlock}>
              {/* > 'WORKFLOW STAGE' label above pipeline - change here */}
              <div className={styles.pipelineTitle}>WORKFLOW STAGE</div>
              <Pipeline steps={content.pipeline.steps} accent={accent}/>
            </div>
          )}
        </div>
        {/* Ring renders only when the panel defines one. `content.ring.isText ??
            false` passes the flag through, defaulting to false if the data omits it. */}
        {content.ring && (
          <ProgressRing
            value={content.ring.value}
            label={content.ring.label}
            accent={accent}
            isText={content.ring.isText ?? false}
          />
        )}
      </div>

      {/* -- DATA TABLE --
          > COLUMN HEADERS: change the four span strings below
          > ROW DATA:       edit PANEL_CONTENT[module][step].rows
          > BADGE COLOURS:  add .badge_<statusword> in MockupPanel.module.css
      */}
      <div className={styles.tableBlock}>
        <div className={styles.tableHead}>
          <span>RECORD</span>   {/* > col 1 header */}
          <span>DETAIL</span>   {/* > col 2 header */}
          <span>STATUS</span>   {/* > col 3 header */}
          <span>VALUE</span>    {/* > col 4 header */}
        </div>
        {/* Render one <TableRow> per data row. `.map` yields the JSX list; `index`
            is passed down so each row can compute its own stagger delay. */}
        {content.rows.map((row, i) => (
          <TableRow key={i} row={row} accent={accent} index={i}/>
        ))}
      </div>

      {/* -- SYSTEM FOOTER --
          > SYSTEM NAME:  change 'NEOSYS v4.1' below
          > STATUS TEXT:  change 'ALL SYSTEMS NOMINAL' below
          > TIMEZONE:     change 'GST' below; locale set above in toLocaleTimeString
      */}
      <div className={styles.footer}>
        <span><span className={styles.footerDot}/>NEOSYS v4.1</span>
        <span>{moduleLabel}</span>
        <span style={{ marginLeft: 'auto' }}>ALL SYSTEMS NOMINAL</span>
        <span>{now} GST</span>
      </div>
    </div>
  )
}
