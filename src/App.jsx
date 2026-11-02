// --
// App.jsx - the ROOT component. It renders every section of the page top-to-
// bottom and owns the single piece of cross-section state: the demo/sales modal.
//
// Mental model: this is the "table of contents" of the site. Each section is its
// own component; App stacks them in order and hands the ones with call-to-action
// buttons a shared `openDemo` function so any of them can pop the modal.
// --

import { useCallback, useEffect, useState } from 'react'
// Each of these imports one section component. Import order doesn't matter, but
// the RENDER order below is the visual order on the page.
import Navbar    from './components/Navbar'
import Hero      from './components/Hero'
import Stats     from './components/Stats'
import Products  from './components/Products'
import SocialProof from './components/SocialProof'
import Pricing   from './components/Pricing'
import News      from './components/News'
import Reach     from './components/Reach'
import WorldMap  from './components/WorldMap'
import CTA       from './components/CTA'
import Footer    from './components/Footer'
import DemoModal from './components/DemoModal'
import { useSectionSnap } from './hooks/useSectionSnap'

// `export default` marks this as the file's primary export (main.jsx imports it
// as `App`). A React component is just a function that returns JSX (what to draw).
export default function App() {
  // One shared demo/sales modal. `intent` switches the copy:
  //   'demo'  > Request a Demo   'sales' > Contact Sales
  // useState returns a [value, setter] PAIR (array destructuring). `demo` is the
  // current state object; `setDemo` replaces it (and triggers a re-render).
  // WHY state (not a ref): the modal's open/closed status must drive what's on
  // screen, and state is what makes React re-render when it changes.
  const [demo, setDemo] = useState({ open: false, intent: 'demo' })

  // Some buttons pass openDemo straight to onClick, so `intent` may be a
  // click event - anything that isn't a known intent falls back to 'demo'.
  // useCallback MEMOIZES this function: it returns the SAME function instance
  // across re-renders (as long as its deps - here `[]`, none - don't change).
  // WHY: these callbacks are passed as props to child sections; a stable identity
  // means those children (some wrapped in React.memo) don't needlessly re-render
  // just because App re-rendered.
  const openDemo = useCallback((intent) => {
    // Ternary: if the caller explicitly asked for 'sales', use it; otherwise
    // (including when `intent` is actually a click event object) default to 'demo'.
    setDemo({ open: true, intent: intent === 'sales' ? 'sales' : 'demo' })
  }, [])
  const closeDemo = useCallback(() => {
    // The updater form of the setter: setDemo((d) => ...) receives the CURRENT
    // state `d` and returns the next one. `{ ...d, open: false }` SPREADS the old
    // object's fields into a new object, then overrides `open`. WHY spread: we
    // keep `intent` intact and only flip `open`, without mutating the old object.
    setDemo((d) => ({ ...d, open: false }))
  }, [])

  // After a flick that comes to rest near a section boundary, glide the last few
  // pixels so the section lands flush under the transparent navbar. Disabled
  // while the modal owns the scroll, so closing it never nudges the page.
  useSectionSnap(!demo.open)

  // Overlay-scrollbar behavior on every browser (see globals.css): the page
  // scrollbar's thumb is transparent until we add `is-scrolling` to <html>.
  // This flips it on during active scrolling and removes it ~700ms after the
  // last scroll event, so the thumb fades out when idle - mirroring Firefox's
  // native auto-hide in Chromium/Edge/Safari, which have no CSS equivalent.
  useEffect(() => {
    const root = document.documentElement
    let timer
    const onScroll = () => {
      root.classList.add('is-scrolling')
      clearTimeout(timer)
      timer = setTimeout(() => root.classList.remove('is-scrolling'), 700)
    }
    // passive: we never preventDefault, so the browser can scroll without
    // waiting on this handler. capture: true also catches scrolls inside nested
    // scroll containers, keeping the page bar's visibility in sync.
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      clearTimeout(timer)
    }
  }, [])

  // The returned JSX describes the page. `<>...</>` is a FRAGMENT - an invisible
  // wrapper that lets us return multiple sibling elements without adding an extra
  // <div> to the DOM (a component must return a single root node).
  return (
    <>
      {/* Sections that can open the modal receive `onDemoClick={openDemo}` as a
          PROP - that's how a parent passes data/functions down to a child. The
          child calls onDemoClick(...) and it runs openDemo up here in App. */}
      {/* SKIP LINK. Off-screen until it takes focus, which makes it the very
          first Tab stop on the page. Without it a keyboard or screen-reader
          user had to tab the logo, six nav links and the CTA - eight stops -
          on every single arrival before reaching any content, and there was no
          "jump to main" target at all. 2026-09-19 audit §3.1. It must stay the
          first focusable element in the DOM, so leave it above <Navbar>. */}
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Navbar onDemoClick={openDemo} />
      {/* <main> is the landmark the skip link lands on, and the one every
          screen reader offers as "main content". It wraps the nine sections
          but NOT the navbar, footer or modal - those are their own landmarks.
          Safe to wrap: useSectionSnap and Navbar's chameleon band detection
          both query the whole document (section[id] / [data-navband]), not
          direct children of <body>, and no CSS uses a structural selector
          here. */}
      <main id="main-content" tabIndex={-1}>
        <Hero onDemoClick={openDemo} />
        {/* Stats/SocialProof/News/Reach take no props - they're purely static
            content, so App passes them nothing. */}
        <Stats />
        <Products onDemoClick={openDemo} />
        <SocialProof />
        <Pricing onDemoClick={openDemo} />
        <News />
        <Reach />
        <WorldMap />
        <CTA onDemoClick={openDemo} />
      </main>
      {/* Footer takes no props: it used to repeat the Request-a-Demo button on
          mobile, but CTA renders directly above it with the same button, so the
          two stacked ~100px apart. The repeat was removed 2026-09-19. */}
      <Footer />
      {/* The modal is always mounted but controlled by props: `open` decides
          whether it's visible, `intent` picks its copy, and `onClose` lets it ask
          App to close it. Keeping it here (a sibling of all sections) means any
          section's button can control the one shared modal. */}
      <DemoModal open={demo.open} intent={demo.intent} onClose={closeDemo} />
    </>
  )
}
