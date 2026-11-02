// --
// Reach.jsx - the "global presence" section: copy + a list of office tags on the
// left, and a small stats grid on the right. Both lists come from data arrays.
// --

import { memo } from 'react'
import { REACH_HEADER, REACH_OFFICES, REACH_STATS } from '../data/siteData'
import { useReveal } from '../hooks/useReveal'
import Flag from './Flag'
import TitleLines from './TitleLines'
import styles from './Reach.module.css'

// memo: static content - never re-render on App state changes (modal toggle)
export default memo(function Reach() {
  const ref = useReveal()

  return (
    <section id="reach" className={`${styles.reach} reveal`} ref={ref} data-navband="accent">
      <div>
        <p className={styles.reachEyebrow}>{REACH_HEADER.eyebrow}</p>
        <h2 className={styles.reachTitle}><TitleLines lines={REACH_HEADER.titleLines} /></h2>
        <p className={styles.reachBody}>{REACH_HEADER.body}</p>
        <div className={styles.offices}>
          {/* REACH_OFFICES is an array of { code, label }, derived from OFFICES
              in siteData.js. The unique label is the key; <Flag> renders the inline SVG flag ahead of the name. */}
          {REACH_OFFICES.map((office) => (
            <span key={office.label} className={styles.officeTag}>
              <Flag code={office.code} />
              {office.label}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.reachStats}>
        {/* Each REACH_STATS item is an object; we destructure { num, label } right
            in the map parameter, and use the unique `label` as the key. */}
        {REACH_STATS.map(({ num, label }) => (
          <div key={label} className={styles.reachStat}>
            <div className={styles.reachStatNum}>{num}</div>
            <div className={styles.reachStatLabel}>{label}</div>
          </div>
        ))}
      </div>
    </section>
  )
})
