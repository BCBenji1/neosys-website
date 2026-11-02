// --
// useReveal.js - a CUSTOM HOOK for scroll-triggered "fade in on reveal".
//
// A custom hook is just a function whose name starts with "use" and that calls
// other React hooks inside it. This one hands back a `ref` you attach to any
// element; when that element scrolls into view, it gets a `visible` CSS class
// added. Pair it with a CSS transition on `.visible` to animate the entrance.
// --

import { useEffect, useRef } from 'react'

export function useReveal() {
  // useRef creates a stable "box" that survives across re-renders. `ref.current`
  // starts as null and will later hold the actual DOM element once React attaches
  // it (via <div ref={ref}> in the consuming component).
  // WHY useRef and not useState: we don't want changing this value to trigger a
  // re-render - we just need a durable handle to the DOM node. useState would
  // re-render on every change; useRef is the right tool for "remember a value
  // but don't react to it."
  const ref = useRef(null)

  // useEffect runs code AFTER React has rendered and painted to the screen - the
  // right place for "side effects" that touch the outside world (here, the
  // browser's IntersectionObserver API). React guarantees the DOM node is
  // attached to ref.current by the time this runs.
  // The `[]` dependency array at the bottom means "run this ONCE after the first
  // render, and never again" - we only need to set up the observer a single time.
  useEffect(() => {
    // Grab the actual DOM node the consumer attached our ref to.
    const el = ref.current
    // Guard: if the ref was never attached to anything, bail out early. `return`
    // here exits the effect (it doesn't return a cleanup function in this case).
    if (!el) return

    // IntersectionObserver is a browser API that efficiently watches whether an
    // element is on-screen, WITHOUT us having to listen to scroll events and do
    // expensive position math on every pixel of scroll. The browser tells us only
    // when the "intersecting" state actually changes.
    const observer = new IntersectionObserver(
      // This callback fires whenever a watched element crosses the threshold.
      // `entries` is an array of the elements whose visibility changed.
      (entries) => {
        // .forEach() loops over each entry to run a side effect (mutate the DOM);
        // we're not building a new array, so .forEach (not .map) is correct here.
        entries.forEach((entry) => {
          // entry.isIntersecting is true once the element is at least `threshold`
          // visible. When it becomes visible...
          if (entry.isIntersecting) {
            // ...add the 'visible' class, which triggers the CSS reveal animation.
            entry.target.classList.add('visible')
            // ...then stop watching this element. This makes the reveal ONE-SHOT:
            // once revealed it stays revealed, and we free the observer's work so
            // scrolling back up/down doesn't re-trigger or waste cycles.
            observer.unobserve(entry.target)
          }
        })
      },
      // Options object: threshold 0.1 means "fire once 10% of the element is
      // visible" - a small amount, so the reveal starts as the element begins to
      // enter the viewport rather than waiting until it's fully on-screen.
      { threshold: 0.1 }
    )

    // Start watching our element.
    observer.observe(el)

    // The function returned from useEffect is its CLEANUP function. React runs it
    // when the component unmounts (or before re-running the effect). Disconnecting
    // the observer prevents memory leaks / callbacks firing on a dead component.
    return () => observer.disconnect()
  }, []) // <- empty deps: set up once on mount, tear down on unmount.

  // Hand the ref back so the component can do <element ref={ref}>.
  return ref
}
