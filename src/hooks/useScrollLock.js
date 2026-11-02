// --
// useScrollLock.js - reference-counted `body { overflow: hidden }` for modals.
//
// WHY a shared counter and not a raw assignment per modal - two modals can be
// locked at once. Opening REQUEST A DEMO from inside the Explore walkthrough
// closes ExploreModal and opens DemoModal in the same tick, but ExploreModal
// only restores scrolling when its exit animation ends 420ms later. With each
// modal assigning `document.body.style.overflow` directly, that late restore
// unlocked the page underneath an already-open DemoModal (on iOS: "closing the
// modal leaves you somewhere else on the page"). Two owners of one global can't
// be fixed by tuning timeouts - so ownership is counted here instead, and the
// body is only released when the LAST holder lets go.
// --

import { useEffect } from 'react'

// Module scope, so every consumer shares one counter.
let holders = 0
// What `overflow` was before the first lock, restored when the last one ends.
// Captured rather than hardcoded to '' so we don't clobber a page-level value.
let restoreTo = ''

function acquire() {
  if (holders === 0) {
    restoreTo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  holders += 1
}

function release() {
  // Guard against a stray release (e.g. StrictMode double-invoking cleanup)
  // driving the count negative, which would strand the page locked.
  if (holders === 0) return
  holders -= 1
  if (holders === 0) document.body.style.overflow = restoreTo
}

/**
 * Holds a page-scroll lock for as long as `locked` is true.
 *
 * Pass `phase !== 'closed'` rather than the raw `open` prop: that keeps the
 * page locked through the exit animation, matching how the modals behaved when
 * each owned the lock itself, and releases exactly when a modal reaches its
 * fully-closed phase.
 */
export function useScrollLock(locked) {
  useEffect(() => {
    if (!locked) return
    acquire()
    return release
  }, [locked])
}
