// --
// WorldMap.jsx - the "offices / contact" section. A dot-grid world map (inline
// SVG, dots pre-computed in worldDots.js) with one pin per office.
//
// One piece of state (`active` - an office index, or null) drives everything:
//   • desktop - hovering/focusing a pin opens its contact card
//   • both    - the map "flies" to that office (see the zoom notes below)
//   • mobile  - the folder drawer below the map opens that office's panel
//
// On mobile the pins are deliberately decorative (they sit too close to tap
// safely at phone width), so the drawer is the touch UI and the source of truth
// for assistive tech there.
// --
import { memo, useEffect, useRef, useState } from 'react'
import { OFFICES, OFFICES_HEADER } from '../data/siteData'
import { WORLD_DOTS } from '../data/worldDots'
import { useReveal } from '../hooks/useReveal'
import Flag from './Flag'
import TitleLines from './TitleLines'
import styles from './WorldMap.module.css'

// Equirectangular projection - MUST match scripts/genWorldDots.mjs.
const LON_MIN = -180, LON_MAX = 180, LAT_MAX = 83, LAT_MIN = -56
const VIEW_W = 360, VIEW_H = 139
const projX = (lon) => ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * 100 // percent
const projY = (lat) => ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * 100 // percent

// Radius of one stipple dot, in viewBox user units.
const DOT_R = 0.7

// The office whose details head the section. The HQ is the one general enquiries
// should reach, and OFFICES carries a `role` saying which that is - so find it
// rather than hardcoding an index that a data edit could silently invalidate.
const HQ = OFFICES.find((o) => o.role === 'Headquarters') ?? OFFICES[0]

// How far the map flies in on the selected office. Deliberately conservative:
// the stipple is a ~3°-spaced grid, so past ~2.5x it reads as scattered dots
// rather than as land.
const MAP_ZOOM = 2

// Flying IN is the section's one flourish, so it takes its time. Flying OUT is
// just the map resetting - and every pin slides under the cursor while it runs,
// so a matching 1.1s unwind means leaving one office and reaching for the next
// lands you on empty map. Same curve, a third of the distance in time.
const FLY_IN = '1100ms'
const FLY_OUT = '420ms'

// The whole stipple as ONE path instead of ~1,700 <circle> elements.
// Each dot is a zero-length subpath ("M x y h0"); with stroke-linecap: round
// (set in the CSS, along with stroke-width: 2 * DOT_R) the renderer draws each
// one as a filled round cap - visually identical to the old circles, but a
// single DOM node instead of one per dot. That is also what makes the zoom
// cheap: one transformed element, not seventeen hundred. Built once at module
// load, since WORLD_DOTS is static. Coordinates keep 2 decimals: the map is
// ~1100px wide for 360 user units, so 0.01 unit is ~0.03px - invisible.
const DOT_PATH = WORLD_DOTS
  .map(([x, y]) => `M${(x * VIEW_W).toFixed(2)} ${(y * VIEW_H).toFixed(2)}h0`)
  .join('')

// memo: static content - never re-render on App state changes (modal toggle).
export default memo(function WorldMap() {
  const ref = useReveal()
  // Index of the selected office, or null. Drives the card, the zoom and the
  // open drawer folder alike.
  const [active, setActive] = useState(null)

  // The last office we zoomed to, which lags `active` by never going back to
  // null. The scale animates 2 > 1 on the way out, and it must unwind about the
  // SAME origin it wound up around - if the origin snapped back to the centre
  // at the same time, the map would pan sideways as it zoomed out.
  const [zoomIdx, setZoomIdx] = useState(null)
  useEffect(() => {
    if (active !== null) setZoomIdx(active)
  }, [active])

  // True only during the synchronous focus() below, so the pin's onFocus gate
  // can tell an Escape focus-restore apart from a real keyboard focus and not
  // instantly reopen the card it just closed.
  const escRestoreRef = useRef(false)

  // WCAG 1.4.13: Escape dismisses the open card even when it was opened by
  // hover and nothing has focus - so the listener lives on window, not the pin.
  // If focus was inside the card or the open folder (their tel:/mailto: links),
  // hiding it would drop focus to <body>; return it to the control that owns
  // the disclosure instead, per the standard pattern. [data-office] marks both
  // owners: the pin wrapper on desktop, the folder <li> on mobile.
  useEffect(() => {
    if (active === null) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const owner =
        document.activeElement instanceof Element
          ? document.activeElement.closest('[data-office]')
          : null
      setActive(null)
      const btn = owner?.querySelector('button')
      if (btn && document.activeElement !== btn) {
        escRestoreRef.current = true
        btn.focus()
        escRestoreRef.current = false
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  // -- The fly-to transform --
  // The stipple <svg> and the .pins overlay are two boxes of identical size and
  // position, so giving BOTH the same transform-origin and the same scale keeps
  // them locked together - the pins can't drift off the land they mark.
  //
  // The origin is the selected pin itself rather than the map centre. That one
  // point is the fixed point of a scale, so the hovered pin stays exactly under
  // the cursor while the world expands away from it; recentring instead would
  // slide the pin out from under the pointer, fire pointerleave, and oscillate.
  //
  // .pinWrap then counter-scales by 1/zoom so pins and cards keep their real
  // size, and the stipple's stroke-width is divided by the zoom so the dots
  // hold their size too and the grid simply spreads apart.
  const zoomOffice = zoomIdx === null ? null : OFFICES[zoomIdx]
  const zoomVars = {
    '--zoom': active === null ? 1 : MAP_ZOOM,
    '--ox': zoomOffice ? `${projX(zoomOffice.lon)}%` : '50%',
    '--oy': zoomOffice ? `${projY(zoomOffice.lat)}%` : '50%',
    '--fly': active === null ? FLY_OUT : FLY_IN,
  }

  return (
    <section id="offices" aria-labelledby="offices-title" className={`${styles.offices} reveal`} ref={ref}>
      {/* The heading used to sit alone above the map, which left the whole right
          half of the section empty AND meant this - the page's "Contact" target
          - showed no way to make contact until you hovered a pin. The direct
          block fills both gaps with the HQ's own details (straight out of
          OFFICES[0], nothing hardcoded). Desktop only: on mobile the drawer's
          first folder is the same office, an arm's length below. */}
      <div className={styles.head}>
        <div>
          <p className="section-eyebrow">{OFFICES_HEADER.eyebrow}</p>
          <h2 id="offices-title" className="section-title"><TitleLines lines={OFFICES_HEADER.titleLines} /></h2>
        </div>
        <div className={styles.direct}>
          <p className={styles.directLabel}>{OFFICES_HEADER.contactLabel}</p>
          <a className={styles.directLink} href={`mailto:${HQ.email}`}>{HQ.email}</a>
          <a className={styles.directLink} href={`tel:${HQ.phone.replace(/\s/g, '')}`}>
            {HQ.phone}
          </a>
          <p className={styles.directNote}>{HQ.role} · {HQ.city}</p>
        </div>
      </div>

      <div className={styles.mapWrap} style={zoomVars}>
        {/* Clips the zoomed stipple to the map box. The pin layer is a SIBLING
            of this, deliberately outside the clip, so hover cards can still
            overhang the map's edge the way they always have. */}
        <div className={styles.mapClip}>
          {/* Decorative stipple continents. currentColor lets the dots follow
              the colour token set on .map. aria-hidden: the drawer below carries
              the real, readable content. */}
          <svg
            className={styles.map}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <path className={styles.dots} d={DOT_PATH} style={{ '--dot-w': DOT_R * 2 }} />
          </svg>
        </div>

        {/* Pin overlay - same box as the SVG, so percentage positions line up
            with the projected dots at every zoom level. */}
        <div className={styles.pins}>
          {OFFICES.map((o, i) => {
            const x = projX(o.lon)
            const y = projY(o.lat)
            const active_ = active === i
            const alignX = x < 22 ? 'left' : x > 78 ? 'right' : 'center'
            const alignY = y < 34 ? 'below' : 'above'
            return (
              <div
                key={o.city}
                data-office={i}
                className={styles.pinWrap}
                data-active={active_ || undefined}
                data-dim={(active !== null && !active_) || undefined}
                style={{ left: `${x}%`, top: `${y}%` }}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setActive(i) }}
                onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive((c) => (c === i ? null : c)) }}
                onFocus={(e) => { if (!escRestoreRef.current && e.target.matches(':focus-visible')) setActive(i) }}
                onBlur={(e) => {
                  // keep the card open while focus moves to its inner links
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    setActive((c) => (c === i ? null : c))
                  }
                }}
              >
                <button
                  type="button"
                  className={styles.pin}
                  data-active={active_ || undefined}
                  aria-label={`${o.city}, ${o.role}`}
                  aria-expanded={active_}
                  aria-controls={`office-card-${i}`}
                  onClick={() => setActive((c) => (c === i ? null : i))}
                >
                  <span className={styles.pinDot} />
                  <span className={styles.pinPulse} aria-hidden="true" />
                </button>

                {/* Targeting reticle - only drawn on the office being flown to. */}
                <span className={styles.reticle} aria-hidden="true" />

                {active_ && (
                  <div
                    id={`office-card-${i}`}
                    className={styles.card}
                    data-alignx={alignX}
                    data-aligny={alignY}
                  >
                    {/* Head mirrors the folder layout: flag + city + role
                        badge - the tidy, organized presentation reused here. */}
                    <div className={styles.cardHead}>
                      <Flag code={o.code} />
                      <span className={styles.cardCity}>{o.city}</span>
                      <span className={styles.cardRole}>{o.role}</span>
                    </div>
                    <address className={styles.cardAddress}>
                      {o.address.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </address>
                    <a className={styles.cardLink} href={`tel:${o.phone.replace(/\s/g, '')}`}>
                      {o.phone}
                    </a>
                    <a className={styles.cardLink} href={`mailto:${o.email}`}>
                      {o.email}
                    </a>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Mobile-only office drawer (hidden on desktop, where the pin hover
          cards carry this content). A stack of folders: each closed one is a
          hairline row whose role reads as a tracked label; the open one lifts,
          takes the orange spine, and reveals its panel - and the map flies to
          it, since both read the same `active` state. */}
      <ul className={styles.drawer}>
        {OFFICES.map((o, i) => (
          <li
            key={o.city}
            data-office={i}
            className={styles.folder}
            data-open={active === i || undefined}
          >
            <button
              type="button"
              className={styles.folderTab}
              aria-expanded={active === i}
              aria-controls={`office-panel-${i}`}
              onClick={() => setActive((c) => (c === i ? null : i))}
            >
              <Flag code={o.code} />
              <span className={styles.folderCity}>{o.city}</span>
              <span className={styles.folderRole}>{o.role}</span>
              {/* Without this the rows read as a static list - nothing said they
                  opened. Rotates to point down while the folder is open. */}
              <svg className={styles.folderChevron} viewBox="0 0 12 12" aria-hidden="true">
                <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
            <div className={styles.folderBody} id={`office-panel-${i}`} hidden={active !== i}>
              <address className={styles.folderAddress}>
                {o.address.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </address>
              {/* Bordered so they read as the two things you can DO here. As
                  bare text they were indistinguishable from the address above,
                  and their invisible 44px tap targets made the panel's spacing
                  look accidental. */}
              <div className={styles.folderActions}>
                <a className={styles.folderLink} href={`tel:${o.phone.replace(/\s/g, '')}`}>
                  {o.phone}
                </a>
                <a className={styles.folderLink} href={`mailto:${o.email}`}>
                  {o.email}
                </a>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
})
