// --
// useStepPager.js - horizontal drag-to-page for the mobile Explore modal.
//
// AXIS LOCK: the first 10px of movement decides whether this gesture is a page
// (x) or a scroll (y). Once locked to y we never hijack it, so the expanded
// body paragraph and the panel's RECORDS list still scroll normally.
// EDGE RESISTANCE: dragging past the first/last step moves at 25% so the
// gesture feels bounded rather than broken.
// --

import { useRef, useState } from 'react'

const THRESHOLD = 56   // px of travel that commits a page change
const LOCK_SLOP = 10   // px before the axis is decided

export function useStepPager({ index, count, onChange }) {
  const start = useRef(null)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)

  const reset = () => { start.current = null; setDragging(false); setDragX(0) }

  return {
    dragX,
    dragging,
    handlers: {
      onPointerDown: (e) => {
        // Ignore secondary buttons and any gesture that starts on a control -
        // a drag begun on MORE or a panel sub-tab is a mis-tap, not a page.
        if (e.button != null && e.button !== 0) return
        if (e.target.closest('button')) return
        start.current = { x: e.clientX, y: e.clientY, axis: null, id: e.pointerId }
      },
      onPointerMove: (e) => {
        const p = start.current
        if (!p) return
        const dx = e.clientX - p.x
        const dy = e.clientY - p.y
        if (p.axis === null) {
          if (Math.abs(dx) < LOCK_SLOP && Math.abs(dy) < LOCK_SLOP) return
          p.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        }
        // No setPointerCapture here on purpose. These handlers live on the step
        // screen, which spans the whole drag area, so capture buys nothing - and
        // calling it mid-gesture made the browser fire pointercancel and drop
        // the swipe whenever the gesture followed an earlier one.
        if (p.axis !== 'x') return
        const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === count - 1)
        setDragging(true)
        setDragX(atEdge ? dx * 0.25 : dx)
      },
      onPointerUp: () => {
        const p = start.current
        if (!p || p.axis !== 'x') { reset(); return }
        const dx = dragX
        reset()
        if (dx < -THRESHOLD && index < count - 1) onChange(index + 1)
        else if (dx > THRESHOLD && index > 0) onChange(index - 1)
      },
      onPointerCancel: reset,
    },
  }
}
