// --
// News.jsx - the "regulatory compliance" news section: a heading/blurb on one
// side and a grid of country cards on the other. Content comes from the
// NEWS_CARDS data array; this file only lays it out.
// --

import { memo } from 'react'
import { NEWS_CARDS, NEWS_HEADER } from '../data/siteData'
import { useReveal } from '../hooks/useReveal'
import Flag from './Flag'
import TitleLines from './TitleLines'
import styles from './News.module.css'

// memo: static content - never re-render on App state changes (modal toggle)
export default memo(function News() {
  // Ref for the scroll-in reveal (adds `visible` class when this scrolls into view).
  const ref = useReveal()

  return (
    <section id="news" aria-labelledby="news-title" className={`${styles.news} reveal`} ref={ref}>
      <div className={styles.newsInner}>
        <div>
          {/* "section-eyebrow" is a GLOBAL class (from globals.css), not a module
              class - that's why it's a plain string, not styles.something. */}
          <p className="section-eyebrow">{NEWS_HEADER.eyebrow}</p>
          {/* One titleLines entry per line; TitleLines puts a <br /> between them. */}
          <h2 id="news-title" className={styles.newsTitle}><TitleLines lines={NEWS_HEADER.titleLines} /></h2>
          <p className={styles.newsDesc}>{NEWS_HEADER.desc}</p>
        </div>
        <div className={styles.newsCards}>
          {/* Render one card per entry in the data array. */}
          {NEWS_CARDS.map((card, i) => (
            <div
              key={i}
              className={styles.newsCard}
              // Conditional inline style via a TERNARY: if this card is flagged
              // `span`, make it span the full grid width (grid-column 1 / -1);
              // otherwise apply no extra style ({}). This lets one card go
              // full-width without a separate class.
              style={card.span ? { gridColumn: '1 / -1' } : {}}
            >
              {/* The regional-expansion card uses a plain 🌍 emoji (it renders
                  cross-platform, unlike the regional-indicator flag emoji);
                  the country cards inject an inline SVG flag via <Flag>. */}
              <div className={styles.newsCardFlag}>
                {card.flag === 'globe'
                  ? <span className={styles.newsCardEmoji}>🌍</span>
                  : <Flag code={card.flag} />}
              </div>
              <div className={styles.newsCardTitle}>{card.title}</div>
              <div className={styles.newsCardBody}>{card.body}</div>
              {/* Two classes combined: the base badge style PLUS a state class
                  chosen by ternary - `live` (green "already compliant") vs `soon`
                  (upcoming). The data's badgeType drives which one applies. */}
              <span className={`${styles.newsBadge} ${card.badgeType === 'live' ? styles.live : styles.soon}`}>
                {card.badge}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
})
