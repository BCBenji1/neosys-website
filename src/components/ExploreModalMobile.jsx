// --
// ExploreModalMobile.jsx - the ≤900px presentation of the Explore walkthrough.
//
// PURE PRESENTATION. All state (activeTab, step, lifecycle, keyboard) lives in
// ExploreModal in Products.jsx and arrives here as props - there is no second
// copy of the walkthrough state machine and no second read of productsData.
//
// The layout is a fixed-height flex column. Everything except the body
// paragraph is `flex: 0 0 auto`; the body is the single `flex: 1 1 auto`
// element, so it absorbs all leftover height and truncates (mask fade + MORE)
// instead of pushing the screen into a scroll.
// --

import { useEffect, useRef, useState } from 'react'
import { TABS, TAB_LABELS } from './productsData'
import MockupPanelMobile from './MockupPanelMobile'
import { useStepPager } from '../hooks/useStepPager'
import styles from './ExploreModalMobile.module.css'

export default function ExploreModalMobile({
  displayName, product, steps, step, activeTab, accent,
  onChangeStep, onChangeModule, onClose, onDemoClick, closeRef,
}) {
  const s = steps[step]
  const boxRef = useRef(null)   // the flex item - owns the available height
  const bodyRef = useRef(null)  // the paragraph inside it
  // `expanded`  - user tapped MORE, body may scroll inside its own box
  // `truncated` - the body does not fit, so the MORE affordance is warranted
  // `starved`   - less than one full line fits, so show none rather than a
  //               sliced-off half-line, which reads as a rendering artifact
  const [expanded, setExpanded] = useState(false)
  const [truncated, setTruncated] = useState(false)
  const [starved, setStarved] = useState(false)
  // `collapsed` - this screen cannot afford both a panel and prose, so the
  //               panel has stood down to a disclosure. Driven by the
  //               measurement below rather than a viewport query: a step can
  //               be starved by height (a 640px phone) OR by width (320px
  //               wraps the headline to four lines), and a max-height query
  //               cannot see the second case.
  // `panelOpen`  - user asked for the panel back; the copy stands down instead.
  const [collapsed, setCollapsed] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)

  // A new step starts collapsed - MORE is a per-step decision.
  useEffect(() => {
    setExpanded(false); setPanelOpen(false); setCollapsed(false); setAboutOpen(false)
    setOverflowing(false)
  }, [step, activeTab])

  // `overflowing` - the LAST RESORT. Even standing the panel down does not
  //   always buy enough: at 320px the chrome plus a four-line headline can
  //   exceed the screen on its own. `.mStep` is `overflow: hidden`, so the
  //   surplus is not merely ugly, it is unreachable. When that happens we hand
  //   the step an explicit scroll - the same trade §6.3 already makes in
  //   landscape, for the same reason: a scroll the reader can act on beats
  //   content quietly clipped out of view.
  const [overflowing, setOverflowing] = useState(false)
  const stepRef = useRef(null)

  // Measure overflow rather than guessing a line count: the same paragraph
  // fits on a 915px screen and doesn't on a 640px one. ResizeObserver catches
  // rotation and browser-chrome height changes.
  //
  // The measurement reads the WRAPPER's height, not the paragraph's. The
  // wrapper is the flex item, so its height is the space the layout has to
  // give and does not change when the paragraph inside is hidden - measuring
  // the paragraph instead would feed its own output back in as its next input.
  useEffect(() => {
    const box = boxRef.current
    const el = bodyRef.current
    const stepEl = stepRef.current
    if (!box || !el || !stepEl) return
    const measure = () => {
      const avail = box.clientHeight
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 20
      const short = avail < lh
      setStarved(short)
      // Starved is truncated by definition - and the flag must stay true, or
      // the MORE control disappears and the text becomes unreachable.
      setTruncated(short || el.scrollHeight > avail + 1)

      // The collapse latch. It lives HERE, inside the measurement, rather than
      // in its own effect keyed on `starved` - that was the shape of a real bug.
      // Keyed on [starved] alone, the latch only re-fired when the flag
      // CHANGED. Wherever collapsing actually fed the body, it did change
      // (true > false > true across a step) and everything worked. At 320px
      // wide the headline wraps to four lines and the body stays starved even
      // once the panel has stood down, so `starved` latched true on step 1 and
      // never moved again: the latch never re-ran, the per-step reset above won
      // uncontested, and from step 2 on the panel returned at its full 159px and
      // overflowed `.mStep` by 88–117px - clipped out of reach, with no
      // disclosure left to recover it. Driving it from the fresh reading instead
      // re-applies it from the reset state on every step, and never acts on a
      // measurement taken for the previous one. Still strictly one-way WITHIN a
      // step (we only ever set it true), so the oscillation the latch exists to
      // prevent - hide panel > body fits > show panel > body starved > hide … -
      // still cannot happen.
      if (short) setCollapsed(true)

      // Last resort, measured on the step itself. Everything above redistributes
      // height between the body and the panel; neither can help when the fixed
      // chrome alone exceeds the screen. `.mStep` is `overflow: hidden`, so any
      // surplus here is unreachable rather than merely cramped - hand it a
      // scroll. Also one-way within a step: granting the scroll is what removes
      // the overflow that justified it, so allowing it to reverse would flap.
      //
      // Gated on `collapsed` so the net cannot fire on a TRANSIENT. Every step
      // begins un-collapsed (the reset above), so the first measurement of a
      // tight step sees the panel at full height and overflowing - but that
      // overflow is about to be solved by the collapse on the line above, and
      // latching a scroll for it would leave 360/375px phones permanently
      // holding a scroll they never needed. Waiting for `collapsed` costs one
      // extra measurement pass (this effect re-runs on it) and means we only
      // ever grant the scroll once standing the panel down has demonstrably
      // failed to buy enough. Safe because overflow implies the body box was
      // squeezed to zero, which implies starved, which implies collapse - so a
      // genuinely overflowing step always reaches this branch collapsed.
      if (collapsed && stepEl.scrollHeight > stepEl.clientHeight + 1) setOverflowing(true)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    ro.observe(stepEl)
    return () => ro.disconnect()
  }, [step, activeTab, expanded, collapsed])

  const isLast = step === steps.length - 1
  const pct = `${((step + 1) / steps.length) * 100}%`
  const pager = useStepPager({ index: step, count: steps.length, onChange: onChangeStep })

  return (
    <div className={styles.mRoot}>

      {/* -- APP BAR -- */}
      <header className={styles.mBar}>
        <button
          ref={closeRef}
          type="button"
          className={styles.mIconBtn}
          onClick={onClose}
          aria-label="Close walkthrough"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <line x1="5" y1="5" x2="19" y2="19" />
            <line x1="19" y1="5" x2="5" y2="19" />
          </svg>
        </button>
        <div className={styles.mBarTitle}>
          <span className={styles.mBarName}>{displayName}</span>
          <span className={styles.mBarEyebrow}>INTERACTIVE WALKTHROUGH</span>
        </div>
        <button
          type="button"
          className={styles.mBarAction}
          onClick={() => { onClose(); onDemoClick?.() }}
        >DEMO</button>
      </header>

      {/* -- MODULE TABS -- */}
      <nav className={styles.mTabs} aria-label="Switch module">
        {TABS.map(t => (
          <button
            key={t}
            type="button"
            className={`${styles.mTab} ${t === activeTab ? styles.mTabOn : ''}`}
            onClick={() => onChangeModule(t)}
            aria-pressed={t === activeTab}
          >{TAB_LABELS[t]}</button>
        ))}
        <span
          className={styles.mTabInd}
          style={{ left: `${TABS.indexOf(activeTab) * (100 / TABS.length)}%`,
                   width: `${100 / TABS.length}%` }}
          aria-hidden="true"
        />
      </nav>

      {/* -- PROGRESS -- */}
      <div className={styles.mProgress}>
        <div className={styles.mProgressTrack}>
          <div className={styles.mProgressFill} style={{ width: pct }} />
        </div>
        <span className={styles.mCounter} aria-live="polite" aria-atomic="true">
          {step + 1} OF {steps.length}
        </span>
      </div>

      {/* -- STEP SCREEN -- */}
      <div
        ref={stepRef}
        className={[
          styles.mStep,
          expanded && styles.mStepReading,
          collapsed && styles.mStepPanelCollapsed,
          overflowing && styles.mStepOverflowing,
          panelOpen && styles.mStepPanelOpen,
          aboutOpen && styles.mStepAboutOpen,
        ].filter(Boolean).join(' ')}
        {...pager.handlers}
        style={{
          transform: `translateX(${pager.dragX}px)`,
          opacity: 1 - Math.min(0.55, Math.abs(pager.dragX) / 320),
          transition: pager.dragging ? 'none' : undefined,
        }}
      >
        <div className={styles.mStepHead}>
          <span className={styles.mStepIcon}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
              stroke={accent} strokeWidth="1.4" strokeLinecap="round"
              strokeLinejoin="round"
              dangerouslySetInnerHTML={{ __html: s.icon }} aria-hidden="true" />
          </span>
          <span className={styles.mStepNum}>STEP {s.num}</span>
        </div>

        <h2 className={styles.mStepTitle}>{s.headline}</h2>

        <div
          ref={boxRef}
          className={`${styles.mStepBodyBox} ${truncated ? '' : styles.mBodyFull}`}
        >
          <p
            ref={bodyRef}
            className={`${styles.mStepBody} ${starved && !expanded ? styles.mBodyStarved : ''}`}
          >{s.body}</p>
        </div>

        {(truncated || expanded) && (
          <button
            type="button"
            className={styles.mMore}
            onClick={() => setExpanded(v => !v)}
          >{expanded ? 'LESS ↑' : 'MORE ↓'}</button>
        )}

        <div className={styles.mCallout}>
          <span className={styles.mCalloutVal}>{s.dataCallout.value}</span>
          <span className={styles.mCalloutLbl}>{s.dataCallout.label}</span>
        </div>

        {/* The module intro, on step 1 only and collapsed by default. On
            desktop this ~400px block repeats on every step; here it would
            eat the whole height budget. */}
        {step === 0 && (
          <div className={styles.mAbout}>
            <button
              type="button"
              className={styles.mAboutBtn}
              onClick={() => setAboutOpen(v => !v)}
              aria-expanded={aboutOpen}
            >
              <span>ABOUT THIS MODULE</span>
              <span className={styles.mAboutChevron}>{aboutOpen ? '−' : '+'}</span>
            </button>
            {aboutOpen && <p className={styles.mAboutText}>{product.desc}</p>}
          </div>
        )}

        {/* Shown only once the step has collapsed - i.e. when this screen could
            not fit the panel and a single line of copy at the same time. */}
        <button
          type="button"
          className={styles.mPanelToggle}
          onClick={() => setPanelOpen(v => !v)}
          aria-expanded={panelOpen}
        >
          <span>{panelOpen ? 'HIDE THE APP VIEW' : 'SEE IT IN THE APP'}</span>
          <span className={styles.mPanelToggleIcon} aria-hidden="true">
            {panelOpen ? '↑' : '↓'}
          </span>
        </button>

        <div className={styles.mPanel}>
          <MockupPanelMobile moduleId={activeTab} activeStep={step} accent={accent} />
        </div>
      </div>

      {/* -- DOCKED ACTION BAR -- */}
      <div className={styles.mNav}>
        <button
          type="button"
          className={styles.mNavPrev}
          onClick={() => onChangeStep(step - 1)}
          disabled={step === 0}
          aria-label="Previous step"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="11 18 5 12 11 6" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.mNavNext}
          onClick={() => { if (isLast) { onClose(); onDemoClick?.() } else onChangeStep(step + 1) }}
        >
          <span>{isLast ? 'REQUEST A DEMO' : 'NEXT'}</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="13 6 19 12 13 18" />
          </svg>
        </button>
      </div>
    </div>
  )
}
