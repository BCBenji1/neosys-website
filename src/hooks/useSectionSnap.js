// --
// useSectionSnap.js - land the page flush on section starts, invisibly.
//
// THE RULE, in one line: only ever correct in the direction the user is already
// scrolling. A correction that continues your motion reads as magnetism; one that
// reverses it reads as the page fighting you.
//
//   • Scrolling DOWN and a section start sits within THRESHOLD *ahead* of the
//     viewport top > glide down onto it.
//   • Scrolling UP and a section start sits within THRESHOLD *above* > glide up
//     onto it.
//   • Never correct backwards. Sitting flush on a boundary and stepping away, the
//     boundary you just left is behind you, so it is ignored and you escape on the
//     very first notch. That asymmetry is what makes it safe for THRESHOLD to be
//     larger than one wheel notch - the thing symmetric snapping can never do.
//
// WHY NOT CSS `scroll-snap-type`. Tried first, reverted. It exposes no threshold
// control and corrects symmetrically, so sitting on a section start one wheel notch
// falls inside the (implementation-defined, ~0.3 × viewport) proximity range and the
// browser undoes it - the page reads as frozen. `mandatory` is worse: sections
// taller than the viewport trap you.
//
// WHY NOT GESTURE SIZE. The previous version here ignored any gesture shorter than
// 180px, on the theory that small scrolls are deliberate positioning. A wheel notch
// is ~100px, so notch-by-notch reading was never corrected at all - and whether
// notches coalesced into one "big" gesture depended on how fast you spun the wheel,
// making landing a function of rhythm. Direction of travel is the discriminator
// that gesture size was clumsily approximating, and it has no timing component.
// --

import { useEffect } from 'react'

// How far the page will travel to finish a landing. Deliberately a little ABOVE one
// wheel notch (~100px in Chrome/Edge on Windows) so a single step toward a boundary
// always lands - safe only because corrections are one-directional.
const THRESHOLD_PX = 140
// Scroll is considered finished this long after the last scroll event. Unlike the
// previous design this only decides *when* a correction runs, never *whether* -
// so scrolling rhythm cannot change the outcome.
const SETTLE_MS = 120
// Long enough that a ≤140px correction reads as drifting into place rather than
// being yanked. Much past ~500ms it starts to feel like the page is running away
// from you after you've stopped.
const GLIDE_MS = 440
// Below this the page is already flush; correcting would just burn a frame.
const MIN_GAP_PX = 2

// Layout position of an element in the document, walking the offsetParent chain.
// NOT getBoundingClientRect(): sections carry the `reveal` class, whose
// `transform: translateY(28px)` shifts their rect while the 0.7s reveal transition
// runs. offsetTop is layout-based and immune to transforms, so a correction
// computed mid-reveal still targets the right place.
function absoluteTop(el) {
  let y = 0
  for (let n = el; n; n = n.offsetParent) y += n.offsetTop
  return y
}

// Ease IN-out, not ease-out. A correction starts from a dead stop, and ease-out is
// at maximum velocity at t=0 - the page lurches into motion, which is what reads as
// "abrupt". Easing in as well means the glide grows out of stillness and settles
// back into it, so the only thing you notice is having arrived.
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

/**
 * @param {boolean} enabled - pass false while a modal owns the scroll, so closing
 *   one never triggers a correction the user didn't ask for.
 */
export function useSectionSnap(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    // Reduced motion: an unrequested glide is precisely what these users opt out
    // of. Anchor links still land flush on their own - only the free-scroll
    // correction is dropped.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let lastY = window.scrollY
    let dir = 0 // -1 up, +1 down, 0 unknown
    let settleTimer
    let raf = 0

    const cancelGlide = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0 }
    }

    const glideTo = (target) => {
      const from = window.scrollY
      const dist = target - from
      const t0 = performance.now()
      cancelGlide()
      const step = (now) => {
        const t = Math.min(1, (now - t0) / GLIDE_MS)
        // `behavior: 'instant'` is load-bearing: globals.css sets
        // `html { scroll-behavior: smooth }`, and a bare scrollTo() inherits it -
        // which would hand every one of these per-frame positions to the browser's
        // own smooth animator and leave two easings fighting for the scrollTop.
        window.scrollTo({ top: from + dist * easeInOutCubic(t), behavior: 'instant' })
        if (t < 1) {
          raf = requestAnimationFrame(step)
        } else {
          // Keep claiming ownership for one more frame: the scroll event for the
          // final scrollTo lands after this callback, and must not be mistaken for
          // the user starting a new gesture.
          raf = requestAnimationFrame(() => { raf = 0; lastY = window.scrollY })
        }
      }
      raf = requestAnimationFrame(step)
    }

    const settle = () => {
      if (raf || !dir) return
      const y = window.scrollY
      const maxY = document.documentElement.scrollHeight - window.innerHeight

      let best = null
      for (const s of document.querySelectorAll('section[id]')) {
        const gap = absoluteTop(s) - y   // >0 = ahead/below, <0 = behind/above
        // The whole design: same sign as travel, within reach, and the nearest such.
        if (Math.sign(gap) !== dir) continue
        if (Math.abs(gap) > THRESHOLD_PX || Math.abs(gap) < MIN_GAP_PX) continue
        if (best === null || Math.abs(gap) < Math.abs(best)) best = gap
      }
      if (best === null) return

      const target = y + best
      // A target past either end of the document can't be reached; scrollTo would
      // clamp and leave the page short of flush, which looks like a failed snap.
      if (target < 0 || target > maxY) return
      glideTo(target)
    }

    const onScroll = () => {
      if (raf) return // our own glide, not the user
      const y = window.scrollY
      if (y !== lastY) dir = y > lastY ? 1 : -1
      lastY = y
      clearTimeout(settleTimer)
      settleTimer = setTimeout(settle, SETTLE_MS)
    }

    // Fresh input during a glide hands control straight back to the user. A
    // correction must never be something you have to fight your way out of.
    const onUserInput = () => {
      if (raf) { cancelGlide(); lastY = window.scrollY }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      window.addEventListener(ev, onUserInput, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
        window.removeEventListener(ev, onUserInput)
      clearTimeout(settleTimer)
      cancelGlide()
    }
  }, [enabled])
}
