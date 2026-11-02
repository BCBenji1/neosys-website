// --
// CTA.jsx - the big "Ready to transform your agency?" call-to-action section near
// the bottom. Two buttons that both open the shared modal (with different intent).
// --

import { CTA_COPY } from '../data/siteData'
import { trackButtonGlow } from '../utils/buttonGlow'
import TitleLines from './TitleLines'
import styles from './CTA.module.css'

// Destructures the single prop `onDemoClick` (the function App passed down to
// open the modal). Writing ({ onDemoClick }) pulls that one field straight out of
// the props object.
export default function CTA({ onDemoClick }) {
  return (
    <section id="cta" aria-labelledby="cta-title" className={styles.cta}>
      {/* Inline style objects use camelCase keys and string values: style={{ marginBottom: '1.4rem' }}
          is the JSX equivalent of style="margin-bottom:1.4rem". Double braces =
          one for "JS expression", one for the object literal. */}
      <p className="section-eyebrow" style={{ marginBottom: '1.4rem' }}>{CTA_COPY.eyebrow}</p>
      <h2 id="cta-title" className={styles.ctaTitle}><TitleLines lines={CTA_COPY.titleLines} /></h2>
      {/* The country count inside this sentence is FACTS.countries (siteData.js). */}
      <p className={styles.ctaSub}>{CTA_COPY.sub}</p>
      <div className={styles.ctaActions}>
        {/* onClick gets an ARROW FUNCTION so we can pass an argument ('demo'). If
            we wrote onClick={onDemoClick('demo')} it would CALL it during render;
            wrapping it in () => ... defers the call to actual click time.
            onDemoClick?.(...) uses optional chaining so it's a safe no-op if the
            prop wasn't passed. onMouseMove wires up the cursor-following glow. */}
        <button className="btn-primary" onClick={() => onDemoClick?.('demo')} onMouseMove={trackButtonGlow}>
          {CTA_COPY.demoCta}
        </button>
        {/* Same pattern with intent 'sales' > the modal shows "Contact Sales" copy. */}
        <button className="btn-ghost" onClick={() => onDemoClick?.('sales')}>
          {CTA_COPY.salesCta}
        </button>
      </div>
    </section>
  )
}
