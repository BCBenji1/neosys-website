// --
// Flag.jsx - renders an accurate, inline flag by code.
//
// Why not just an emoji? Windows doesn't render regional-indicator flag emoji at
// all (it shows the two-letter code, e.g. "US"), so we inject the real public-
// domain SVG markup from FLAG_SVGS instead. The SVG is trusted, static artwork we
// vendored ourselves - hence dangerouslySetInnerHTML is safe here. Size is driven
// by the `--neosys-flag-width` CSS var, which the consumer sets on this element (or an
// ancestor, since custom properties inherit).
// --

import { FLAG_SVGS, FLAG_LABELS } from '../data/flagSvgs'
import styles from './Flag.module.css'

export default function Flag({ code, className = '' }) {
  const svg = FLAG_SVGS[code]
  if (!svg) return null
  return (
    <span
      className={`${styles.flag} ${className}`.trim()}
      role="img"
      aria-label={FLAG_LABELS[code] || code}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
