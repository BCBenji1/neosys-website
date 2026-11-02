/**
 * Shared hex-colour parsing - the one place '#rrggbb' gets picked apart.
 * Consumers: Wisps (0–1 floats for ogl uniforms), MockupPanel
 * ('R G B' string for CSS rgba() tokens), DemoModal (rgba() strings for
 * canvas fills).
 *
 * These are plain utility functions - no React here. They're extracted so every
 * component parses colours the exact same way (and so a bad input degrades to a
 * sensible fallback instead of crashing an animation frame).
 */

// '#rgb' / '#rrggbb' (leading # optional) > [r, g, b] as 0–255 ints,
// or null if it doesn't parse.
export function hexToRgbTuple(hex) {
  // String(hex) coerces whatever we got (could be undefined) to text safely, then
  // .trim() drops stray whitespace.
  let c = String(hex).trim()
  // If it starts with '#', slice it off (slice(1) = everything from index 1 on).
  if (c[0] === '#') c = c.slice(1)
  // Expand shorthand '#abc' > 'aabbcc': split into chars, double each (x + x),
  // rejoin. .map() here DOES build a new array (we're transforming each char),
  // which is why we use it rather than .forEach.
  if (c.length === 3) c = c.split('').map((x) => x + x).join('')
  // Validate: exactly 6 hex digits. The `i` flag makes it case-insensitive. If it
  // doesn't match, return null so callers can fall back to a default.
  if (!/^[0-9a-f]{6}$/i.test(c)) return null
  // Parse the 6 hex digits as a single base-16 integer (0x000000–0xFFFFFF).
  const n = parseInt(c, 16)
  // Bit-shift + mask to pull each byte back out:
  //   (n >> 16) & 255 = top byte  = red
  //   (n >> 8)  & 255 = middle    = green
  //    n        & 255 = low byte  = blue
  // `>>` shifts bits right; `& 255` keeps only the lowest 8 bits (one colour channel).
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// > { r, g, b } in 0–1, for ogl colour uniforms. Falls back to white.
export function hexToRgb01(hex) {
  // Destructure the tuple into r/g/b. The `|| [255,255,255]` gives a white
  // fallback when hexToRgbTuple returned null (invalid input) - ogl shaders
  // expect 0..1 floats, so a crash mid-frame would be bad.
  const [r, g, b] = hexToRgbTuple(hex) || [255, 255, 255]
  return { r: r / 255, g: g / 255, b: b / 255 }
}

// > 'R G B' (space-separated, no commas) for CSS custom properties that feed
// rgb(var(--x) / alpha). Falls back to the brand orange.
export function hexToRgbString(hex) {
  const t = hexToRgbTuple(hex) || [255, 100, 40]
  // .join(' ') turns [255,100,40] into the string "255 100 40" - the exact format
  // modern CSS wants inside rgb(255 100 40 / 0.5).
  return t.join(' ')
}

// > 'rgba(r,g,b,a)' for canvas fills/strokes. Alpha is clamped to [0,1].
export function hexWithAlpha(hex, alpha) {
  const [r, g, b] = hexToRgbTuple(hex) || [255, 255, 255]
  // Template literal (backticks) interpolates the channels. Math.max/min clamp
  // alpha into the legal 0..1 range (defensive against bad callers), and
  // .toFixed(3) trims float noise to 3 decimals.
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`
}
