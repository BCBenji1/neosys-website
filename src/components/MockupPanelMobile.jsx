// --
// MockupPanelMobile.jsx - the ≤900px MockupPanel.
//
// Same PANEL_CONTENT data, three layout changes that make it survive 320px:
//   1. Bars run HORIZONTAL (label | track | value) so tick labels never clip,
//      at any bar count - finance step 06 has nine.
//   2. The 4-column table becomes stacked two-line rows. All rows kept.
//   3. CHART/WORKFLOW and RECORDS are sub-tabs, so the panel is one screen tall.
// The ring, subtitle bar and system footer are not rendered here - see the plan.
// --

import { useCallback, useEffect, useId, useState } from 'react'
import PanelVideo from './PanelVideo'
import { PANEL_CONTENT, getPanelVideo } from './productsData'
import { hexToRgbString } from '../utils/color'
import styles from './MockupPanelMobile.module.css'

// These four groups mirror MockupPanel.module.css exactly. Note that
// 'active' / 'ingesting' / 'shortlist' are NOT amber - they fall through to the
// accent default, which is what .badge_active does on desktop.
const GREEN = ['done','synced','approved','confirmed','offered','onboarded','live','posted','sent','accrued','filed']
const AMBER = ['queued','pending','review','paused','in review']
const RED   = ['revision','alert','warning','draft']

function badgeStyle(status, accentRgb) {
  const s = String(status).toLowerCase()
  if (GREEN.includes(s)) return { color: '#22d6a0', borderColor: 'rgba(34,214,160,.3)', background: 'rgba(34,214,160,.06)' }
  if (AMBER.includes(s)) return { color: '#f5c842', borderColor: 'rgba(245,200,66,.3)', background: 'rgba(245,200,66,.05)' }
  if (RED.includes(s))   return { color: '#ff5050', borderColor: 'rgba(255,80,80,.3)',  background: 'rgba(255,80,80,.05)' }
  // hexToRgbString yields space-separated "R G B", so the alpha needs the
  // modern slash form - rgba(255 100 40, .3) mixes the two syntaxes and is
  // invalid. This is the accent fallback that .badge_active hits on desktop.
  return {
    color: 'var(--neosys-color-accent-primary)',
    borderColor: `rgb(${accentRgb} / .3)`,
    background: `rgb(${accentRgb} / .06)`,
  }
}

export default function MockupPanelMobile({ moduleId = 'media', activeStep = 0, accent = '#ff6428' }) {
  const panels    = PANEL_CONTENT[moduleId] ?? PANEL_CONTENT.media
  const content   = panels[Math.min(activeStep, panels.length - 1)] ?? panels[0]
  const accentRgb = hexToRgbString(accent)
  const [tab, setTab] = useState('viz')
  // useId gives this instance a unique prefix. Several MockupPanelMobiles can
  // be mounted at once (one per step / module), so hardcoded ids would collide
  // and aria-controls would point at the wrong panel.
  const uid = useId()

  // role="tablist" obliges us to implement arrow-key navigation - see the long
  // note on the Products section tab bar. Two tabs, so left and right (and
  // Home/End) all just toggle. 2026-09-19 audit §3.2.
  const onTabKeyDown = useCallback((e) => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
    e.preventDefault()
    // stopPropagation is REQUIRED, not defensive. ExploreModal keeps a window
    // keydown listener that steps the walkthrough on Arrow keys, and it stays
    // mounted on mobile (it is what renders ExploreModalMobile). Without this,
    // one ArrowRight both switched this sub-tab AND advanced the step, which
    // remounted the panel and threw the sub-tab straight back to 'viz'.
    e.stopPropagation()
    const next = e.key === 'Home' ? 'viz'
      : e.key === 'End' ? 'records'
      : (tab === 'viz' ? 'records' : 'viz')
    setTab(next)
    document.getElementById(`${uid}-tab-${next}`)?.focus()
  }, [tab, uid])

  // A new step resets to the visualisation tab.
  useEffect(() => { setTab('viz') }, [moduleId, activeStep])

  // Real footage replaces the drawn panel when productsData sets one (see
  // getPanelVideo). After every hook, so the hook order never changes.
  const video = getPanelVideo(moduleId, activeStep)
  if (video) return <PanelVideo video={video} label={content.title} />

  const hasChart = !!content.chart
  const rows = content.rows ?? []
  const maxBar = hasChart
    ? Math.max(...content.chart.bars.map(b => b.value))
    : 1

  return (
    <div
      className={styles.pPanel}
      style={{ '--neosys-color-accent-primary': accent,
               '--neosys-color-accent-primary-rgb': accentRgb }}
    >
      <div className={styles.pChrome}>
        <span className={styles.pDots}>
          <span className={styles.pDot} data-color="red" />
          <span className={styles.pDot} data-color="yellow" />
          <span className={styles.pDot} data-color="green" />
        </span>
        <span className={styles.pTitle}>{content.title}</span>
        <span className={styles.pLive}><span className={styles.pPulse} />LIVE</span>
      </div>

      <div className={styles.pTabs} role="tablist" aria-label="Panel view">
        {/* tabIndex: roving - only the selected tab is a tab stop, the arrow
            keys move within the group. */}
        <button type="button" role="tab" aria-selected={tab === 'viz'}
          id={`${uid}-tab-viz`} aria-controls={`${uid}-panel`}
          tabIndex={tab === 'viz' ? 0 : -1} onKeyDown={onTabKeyDown}
          className={`${styles.pTab} ${tab === 'viz' ? styles.pTabOn : ''}`}
          onClick={() => setTab('viz')}
        >{hasChart ? 'CHART' : 'WORKFLOW'}</button>
        <button type="button" role="tab" aria-selected={tab === 'records'}
          id={`${uid}-tab-records`} aria-controls={`${uid}-panel`}
          tabIndex={tab === 'records' ? 0 : -1} onKeyDown={onTabKeyDown}
          className={`${styles.pTab} ${tab === 'records' ? styles.pTabOn : ''}`}
          onClick={() => setTab('records')}
        >RECORDS</button>
      </div>

      {/* The scroller doubles as the tabpanel. tabIndex={0} is not decoration:
          a region that scrolls must be reachable by keyboard (WCAG 2.1.1), and
          without it a keyboard user cannot read past the fold of a long
          records list. */}
      <div className={styles.pScroll} id={`${uid}-panel`}
        role="tabpanel" aria-labelledby={`${uid}-tab-${tab}`} tabIndex={0}>
        {tab === 'viz' && (
          <div className={styles.pViz}>
            <div className={styles.pVizLabel}>
              {hasChart ? content.chart.label : 'WORKFLOW STAGE'}
            </div>

            {hasChart && content.chart.bars.map((b, i) => (
              <div key={i} className={styles.pBar}>
                <span className={styles.pBarLabel}>{b.label}</span>
                <span className={styles.pBarTrack}>
                  <span className={styles.pBarFill}
                    style={{ width: `${(b.value / maxBar) * 100}%`, background: accent }} />
                </span>
                <span className={styles.pBarVal}>{b.value}</span>
              </div>
            ))}

            {!hasChart && content.pipeline?.steps.map((p, i) => (
              <div key={i} className={styles.pPipe}>
                <span className={styles.pPipeNode}
                  style={p.done
                    ? { borderColor: accent, background: accent }
                    : { borderColor: 'rgba(255,255,255,.15)', background: '#151616' }}>
                  {p.done && (
                    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
                      <polyline points="2,5 4,8 8,2" fill="none" stroke="#000"
                        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className={`${styles.pPipeLabel} ${p.done ? styles.pPipeDone : ''}`}>
                  {p.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'records' && rows.map((r, i) => (
          <div key={i} className={styles.pRow}>
            <div className={styles.pRowTop}>
              <span className={styles.pRowDot} style={{ background: accent }} />
              <span className={styles.pRowName}>{r.name}</span>
              <span className={styles.pRowVal}>{r.value}</span>
            </div>
            <div className={styles.pRowBot}>
              <span className={styles.pRowMeta}>{r.meta}</span>
              <span className={styles.pRowBadge} style={badgeStyle(r.status, accentRgb)}>
                {r.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
