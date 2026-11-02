// --
// Navbar.jsx - the fixed top navigation. It owns the mobile menu open/closed
// flag and a "Request Demo" button that opens the shared modal.
//
// This file used to own the site's light/dark theme too: a `theme` state seeded
// from <html data-theme>, an effect mirroring it to the DOM + localStorage
// ('neosys-theme'), and a sun/moon toggle button in .navRight. Light mode was
// dropped on 2026-07-31 - see docs/deep-dive/09-app-shell-theming-build.md.
// --

import { useCallback, useEffect, useRef, useState } from 'react'
import { NAV_LINKS } from '../data/siteData'
import { useScrollLock } from '../hooks/useScrollLock'
import { trackButtonGlow } from '../utils/buttonGlow'
import styles from './Navbar.module.css'

/**
 * Navbar - fixed nav with fire-gradient logo and, below 900px, a slide-down
 * mobile menu (the links used to simply disappear on mobile).
 */
export default function Navbar({ onDemoClick }) {
  // menuOpen: is the mobile slide-down menu showing? Boolean state, starts closed.
  const [menuOpen, setMenuOpen] = useState(false)
  // surface: which kind of section is currently under the (transparent) nav?
  //   ''       > default dark surface (no special handling)
  //   'light'  > an off-white contrast band (Stats / SocialProof) - flip to dark ink
  //   'accent' > the orange band (Reach) - the brand-orange hover would vanish, so
  //              swap the hover/CTA treatment.
  // Sections declare their kind via `data-navband="light|accent"`. Drives the
  // chameleon classes below. See the scroll effect further down.
  const [surface, setSurface] = useState('')
  // Ref to the <nav> so the scroll check can measure its height (the "line" the
  // bands cross under).
  const navRef = useRef(null)
  // The hamburger, so the in-menu CTA can hand focus back to it before the menu
  // closes out from under it (see .mobileMenuCta's onClick).
  const menuBtnRef = useRef(null)

  // Chameleon nav: figure out which section is under the transparent bar and
  // recolour accordingly. WHY a scroll check (not IntersectionObserver): IO
  // batches its callbacks and can *coalesce them away* during a fast scroll that
  // then settles - the classic "flicked past into Stats, colour never flipped"
  // bug. Native `scroll` fires every frame right up until the page stops;
  // recomputing geometry on each of those, rAF-throttled, always captures the
  // final resting position.
  useEffect(() => {
    // Array (not NodeList) so we can iterate freely. Each has data-navband.
    const bands = Array.from(document.querySelectorAll('[data-navband]'))
    if (!bands.length) return

    let raf = 0
    let last = '' // avoid setState (and a re-render) when nothing actually changed

    const compute = () => {
      raf = 0
      // The "line" is the nav's vertical middle: whichever band straddles it is
      // the surface directly behind the links. offsetHeight is read live so a
      // responsive nav-height change is picked up for free.
      const line = (navRef.current?.offsetHeight ?? 64) / 2
      let type = ''
      for (const b of bands) {
        const r = b.getBoundingClientRect()
        if (r.top <= line && r.bottom > line) {
          type = b.dataset.navband || 'light'
          break
        }
      }
      if (type !== last) {
        last = type
        setSurface(type)
      }
    }

    // rAF-throttle: collapse a burst of scroll events into one measurement per
    // frame (getBoundingClientRect forces layout, so we don't want it per-event).
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute)
    }

    compute() // set the correct colour for wherever the page loads/restores to
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    // Late layout shifts (web-font swap, scroll restoration on reload) can move
    // the bands after mount - re-measure once everything has settled.
    window.addEventListener('load', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('load', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Cursor-tracked gradient for the NEOSYS logo (same idea as buttonGlow, but
  // writing --neosys-navbar-glow-position-x/--neosys-navbar-glow-position-y instead). Converts the pointer position to a percentage
  // within the logo and stores it in CSS vars the logo's gradient reads.
  const handleLogoMouseMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    e.currentTarget.style.setProperty('--neosys-navbar-glow-position-x', `${x}%`)
    e.currentTarget.style.setProperty('--neosys-navbar-glow-position-y', `${y}%`)
  }, [])

  // Hold the page still behind the open menu. The panel is anchored to the fixed
  // bar so it does not move, but the content sliding underneath it read as a
  // surface that had not decided whether it was modal. The same reference-counted
  // lock both modals already use, so a menu left open when a modal opens cannot
  // double-unlock. See useScrollLock.
  useScrollLock(menuOpen)

  // Close the mobile menu (used by each mobile link's onClick). Stable via useCallback.
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  return (
    <nav
      ref={navRef}
      // aria-label does two jobs. There are two <nav> landmarks on the page
      // and the footer's is already labelled, so without this a screen reader
      // reading the landmark list announced "navigation" and "Footer
      // navigation" - the unlabelled one being the main bar. It is also the
      // only stable hook the print stylesheet has for hiding THIS nav and not
      // the footer's (globals.css @media print).
      aria-label="Main"
      className={`${styles.nav} ${surface === 'light' ? styles.onLight : ''} ${surface === 'accent' ? styles.onAccent : ''}`}
    >
      {/* The logo doubles as a "back to top" link - href="#hero" smooth-scrolls
          to the Hero section via native CSS scroll-behavior (see globals.css). */}
      <a href="#hero" className={styles.logo} onMouseMove={handleLogoMouseMove} aria-label="NEOSYS, back to top">
        NEOSYS
      </a>

      <ul className={styles.navLinks}>
        {/* Render the desktop nav links from data. key={href} because each anchor
            target is unique. */}
        {NAV_LINKS.map(({ href, label }) => (
          <li key={href}>
            <a href={href}>{label}</a>
          </li>
        ))}
      </ul>

      <div className={styles.navRight}>
        {/* "nav-cta" is a global button class. onClick is onDemoClick DIRECTLY
            (not wrapped) - so it receives the click event as its argument; App's
            openDemo treats any non-'sales' argument as 'demo', so that's fine. */}
        <button className="nav-cta" onClick={onDemoClick} onMouseMove={trackButtonGlow}>
          Request Demo
        </button>

        <button
          ref={menuBtnRef}
          className={styles.menuBtn}
          // Toggle the mobile menu. (o) => !o flips the current boolean.
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          // aria-expanded tells assistive tech whether the menu is currently open;
          // aria-controls names the panel it expands, so the relationship is
          // explicit rather than inferred from DOM order.
          aria-expanded={menuOpen}
          aria-controls="nav-mobile-menu"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" width="20" height="20" aria-hidden="true">
            {/* Ternary choosing the icon's inner lines: an "X" (two crossing
                lines) when open, or a "hamburger" (three lines) when closed. The
                <>...</> fragments group the multiple <line>s each branch returns. */}
            {menuOpen
              ? <><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></>
              : <><line x1="3" y1="7" x2="21" y2="7" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="17" x2="21" y2="17" /></>}
          </svg>
        </button>
      </div>

      {/* Mobile slide-down menu */}
      {/* The className CONDITIONALLY appends the "open" modifier class only when
          menuOpen is true (otherwise an empty string). So CSS animates the panel
          in/out based purely on whether that class is present. */}
      <div
        id="nav-mobile-menu"
        className={`${styles.mobileMenu} ${menuOpen ? styles.mobileMenuOpen : ''}`}
      >
        {NAV_LINKS.map(({ href, label }) => (
          // Each mobile link closes the menu on click (so tapping a link navigates
          // AND dismisses the overlay).
          <a key={href} href={href} onClick={closeMenu}>{label}</a>
        ))}
        {/* The bar's Request Demo is hidden below 900px (it squeezed the
            hamburger); the CTA lives here instead, full-width at the foot of
            the menu. `btn-primary` is the same global orange button used in the
            hero, so the treatment matches. */}
        <button
          className={`btn-primary ${styles.mobileMenuCta}`}
          // Hand focus to the hamburger before opening the modal. This button
          // is about to become unfocusable - closeMenu() hides the panel - and
          // DemoModal remembers whatever had focus at open time so it can
          // return it on close. Left alone it would memorise this button and
          // then be unable to focus it, dropping the user on <body> at the top
          // of a ten-screen page. The hamburger is where the menu just was, so
          // it is also the right place to land. Navbar owns this because Navbar
          // is what knows the panel is disappearing.
          onClick={() => { closeMenu(); menuBtnRef.current?.focus(); onDemoClick?.() }}
        >
          Request Demo
        </button>
      </div>
    </nav>
  )
}
