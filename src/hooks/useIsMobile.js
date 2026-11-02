// --
// useIsMobile.js - a live "(max-width: 900px)" subscription, the JS twin of the
// mobile breakpoint used across every Component.module.css.
//
// WHY a hook and not display:none - components use this to NOT MOUNT the heavy
// canvas/WebGL pieces (Wisps, NodeCanvas, Aurora, PricingGraph, AsciiHalo,
// ProductsGears) on phones. A CSS-hidden canvas still initializes WebGL, runs
// its animation loop and downloads the ogl chunk; skipping the render entirely
// is what makes mobile actually cheap (huly.io-style: mobile never pays for
// graphics it doesn't show).
// --

import { useEffect, useState } from 'react'

// Defined once so the initial read and the live listener use the same query.
// Keep in sync with the @media (max-width: 900px) blocks in the CSS modules.
const QUERY = '(max-width: 900px)'

/**
 * True when the viewport is phone/small-tablet sized (≤900px). Live-updates on
 * resize and orientation change, so rotating a tablet re-renders consumers.
 */
export function useIsMobile() {
  // Lazy initializer: read matchMedia once on first render, not every render.
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const onChange = (e) => setIsMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return isMobile
}
