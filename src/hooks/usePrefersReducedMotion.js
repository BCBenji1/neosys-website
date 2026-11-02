// --
// usePrefersReducedMotion.js - a CUSTOM HOOK that tells a component whether the
// user has asked their OS/browser to reduce motion (an accessibility setting for
// people who get motion sickness / vestibular issues from animation).
//
// Components across this site use it to disable or simplify animations. It
// returns a boolean and - crucially - updates LIVE if the user flips the setting
// while the page is open.
// --

import { useEffect, useState } from "react";

// The CSS media query string that represents the "reduce motion" preference.
// Defined once as a module-level constant so both the initial read and the live
// listener use exactly the same query.
const QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Live prefers-reduced-motion subscription. Unlike a one-shot
 * `matchMedia(...).matches` read, flipping the OS/browser setting mid-session
 * takes effect immediately - consumers re-run their animation setup.
 */
export function usePrefersReducedMotion() {
  // useState gives us a reactive value: when `setReduced` is called with a new
  // value, React re-renders any component using this hook, so the UI reflects the
  // change.
  // The argument to useState is a FUNCTION (not just a value) - this is the "lazy
  // initializer" form. React calls it only once, on the first render, to compute
  // the initial state. WHY the function form: it avoids calling window.matchMedia
  // on every single re-render (we only need to read the initial value once).
  const [reduced, setReduced] = useState(
    () => window.matchMedia(QUERY).matches,
  );

  // useEffect subscribes to future changes of the media query. Empty deps `[]`
  // means we set up this subscription once on mount.
  useEffect(() => {
    // matchMedia returns a MediaQueryList object we can both read (.matches) and
    // listen to (change events).
    const mq = window.matchMedia(QUERY);
    // Handler receives the change event; e.matches is the new boolean state.
    // (e) => ... is an arrow function - shorthand for function(e){...}, and it
    // doesn't rebind `this`.
    const onChange = (e) => setReduced(e.matches);
    // Start listening for the user toggling the setting.
    mq.addEventListener("change", onChange);
    // Cleanup: remove the listener on unmount so we don't leak or fire into a
    // dead component.
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Consumers get a simple boolean: true = "user wants less motion."
  return reduced;
}
