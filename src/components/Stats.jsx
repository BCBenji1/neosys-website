// --
// Stats.jsx - the horizontal band of headline numbers ("30+ years", etc.).
// Pure static content: it reads an array of stats and renders one block each,
// with a scroll-in reveal animation.
// --

import { memo } from 'react'
import { STATS, STATS_HEADER } from '../data/siteData' // the data array - content lives in data files, not here
import { useReveal } from '../hooks/useReveal'
// A CSS Module: `styles` is an object mapping our class names to the actual
// (hashed, scoped) class strings generated from Stats.module.css. So
// styles.stats ↔ the `.stats` rule in that file. Scoping means these class names
// can't collide with other components' classes.
import styles from './Stats.module.css'

// memo: static content - never re-render on App state changes (modal toggle)
// React.memo wraps the component so React SKIPS re-rendering it when its props
// haven't changed. Stats takes no props, so once rendered it never needs to
// re-render - even when App re-renders (e.g. opening the modal). Pure perf.
export default memo(function Stats() {
  // Get a ref from the reveal hook and attach it to the section (below). When the
  // section scrolls into view, the hook adds the `visible` class > CSS animates it.
  const ref = useReveal()

  return (
    // Template literal builds the className string: our scoped module class PLUS
    // the plain global `reveal` class (which the CSS transitions target on
    // `.visible`). Both are needed - one for styling, one for the reveal hook.
    <section id="stats" aria-labelledby="stats-title" className={`${styles.stats} reveal`} ref={ref} data-navband="light">
      {/* Mobile-only heading (CSS hides it ≥900px): the stacked cards need a line
          of context above them that the desktop 4-across band doesn't. */}
      <h2 id="stats-title" className={styles.statsHeader}>{STATS_HEADER.title}</h2>
      {/* .map() transforms the STATS array into an array of JSX elements - one
          <div> per stat. This is THE core React pattern for rendering lists:
          data array in, elements out. Here we also DESTRUCTURE each item into
          { num, desc } and grab its index `i` as the second argument. */}
      {STATS.map(({ num, desc }, i) => (
        // `key` is a special prop React needs for list items so it can track
        // which is which across re-renders. Using the index `i` is acceptable
        // here because the list is fixed and never reordered.
        <div key={i} className={styles.statItem}>
          {/* --chars lets the CSS shrink a long number ("1,200+") to fit its
              cell while short ones ("25+") keep the full display size. */}
          <div className={styles.statNum} style={{ '--chars': num.length }}>{num}</div>
          <div className={styles.statDesc}>{desc}</div>
        </div>
      ))}
    </section>
  )
})
