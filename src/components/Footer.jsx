// --
// Footer.jsx - the page footer. Desktop is a single line (logo left, copyright
// right); on phones - where the footer ends a long scroll and the nav is behind
// a hamburger - it also carries a two-column quick-link grid and a one-line
// descriptor. Both are display:none above 900px, so the flat child order below
// still reads as the desktop row.
//
// There used to be a third mobile-only child here: a full-width "Request a Demo"
// button, on the reasoning that "by the time you have scrolled this far the
// navbar's CTA is long gone". That reasoning did not survive measurement - the
// CTA section renders IMMEDIATELY above the footer and already ends with the
// same orange "Request a Demo" button, so on a phone the two landed ~100px
// apart with only a hairline between them. Two identical primary actions
// stacked in one screen read as a rendering mistake and split the tap. The
// section CTA is the one that stays; this one was removed 2026-09-19. Footer
// therefore takes no props at all now.
// --

import { memo } from 'react'
import { COMPANY, FOOTER_COPY, NAV_LINKS } from '../data/siteData' // same links as the navbar - one source
import styles from './Footer.module.css' // styles.footer ↔ .footer in Footer.module.css

// memo: static content and no props, so this renders exactly once.
export default memo(function Footer() {
  return (
    <footer className={styles.footer}>
      {/* Mobile-only quick links. Reuses NAV_LINKS so the footer can never
          drift from the navbar. */}
      <nav className={styles.footerLinks} aria-label="Footer">
        {NAV_LINKS.map(({ href, label }) => (
          <a key={href} href={href}>{label}</a>
        ))}
      </nav>

      <div className={styles.footerLogo}>{COMPANY.name}</div>
      {/* Mobile-only descriptor under the wordmark. */}
      <span className={styles.footerTagline}>{FOOTER_COPY.tagline}</span>
      <span className={styles.footerCopy}>{FOOTER_COPY.copyright}</span>
    </footer>
  )
})
