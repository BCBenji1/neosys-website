// --
// buttonGlow.js - a tiny pointer-tracking helper for the solid orange buttons.
//
// It's an event handler you attach to a button's onMouseMove. As the cursor
// moves, it writes the cursor's position (as a percentage) into two CSS custom
// properties (--neosys-button-glow-position-x / --neosys-button-glow-position-y) on that button. The button's CSS uses those in a
// radial-gradient so the glow "sticks" to the pointer.
// --

// Cursor-tracked soft glow for the solid orange buttons (.btn-primary, .nav-cta).
// Sets --neosys-button-glow-position-x/--neosys-button-glow-position-y on the element so the ::after radial-gradient follows the pointer.
// Without this the glow defaults to 200% (off the right edge) and never shows.
export function trackButtonGlow(e) {
  // `e` is a React synthetic mouse event. e.currentTarget is the element the
  // handler is attached to (the button itself) - as opposed to e.target, which
  // could be a child the mouse is actually over.
  // getBoundingClientRect() gives the button's size and position in the viewport,
  // so we can convert the cursor's absolute coordinates into coordinates relative
  // to the button.
  const rect = e.currentTarget.getBoundingClientRect()
  // e.clientX - rect.left = cursor's horizontal distance from the button's left
  // edge (in px); divide by width and ×100 > a 0–100% position. setProperty writes
  // it into the --neosys-button-glow-position-x CSS variable, which the ::after gradient reads.
  e.currentTarget.style.setProperty('--neosys-button-glow-position-x', `${((e.clientX - rect.left) / rect.width) * 100}%`)
  // Same idea vertically for --neosys-button-glow-position-y.
  e.currentTarget.style.setProperty('--neosys-button-glow-position-y', `${((e.clientY - rect.top) / rect.height) * 100}%`)
}
