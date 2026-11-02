// --
// AsciiHalo.jsx - draws a flickering "ASCII art" glow around the Enterprise
// pricing card on a 2D <canvas>. It measures where the target card sits, builds a
// ring of character-cells around it, and animates them shimmering.
//
// React's role is small: it renders ONE <canvas> and, in a useEffect, runs a
// plain-canvas animation loop against it. The parent (Pricing) passes in refs to
// the card and its wrapper so this component knows what to hug.
// --

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

// Character "ramp" from dense to sparse. Each row is a band (distance from the
// card): closer bands use heavier glyphs (█▓), farther bands fade to light dots
// and spaces. pickChar randomly picks one glyph from a band's row for shimmer.
const CHARS = [
  ["█", "▓", "▓"],
  ["▓", "▒", "▒"],
  ["▒", "░", "░"],
  ["░", "·", "+"],
  ["·", "·", "."],
  [".", "`", " "],
  ["`", " ", " ", " "],
];
const HALO = 38; // how far (px) the ASCII art extends beyond the card on every side
const CELL = 6; // size (px) of each character cell in the grid
const BANDS = CHARS.length; // number of distance bands = rows in CHARS

// The glyphs are 6px tall. On a hi-dpi screen (dpr 2+) the browser rasterises
// them into 12+ device pixels, so ▓ and ▒ keep their internal dither pattern and
// the halo reads as a soft gradient. On a plain 1080p monitor (dpr 1) those same
// glyphs get 6 device pixels - not enough to resolve the dither, so each one
// collapses into a solid block and the bands turn into hard steps.
//
// Fix: never render the bitmap below 2×, whatever the screen reports. On hi-dpi
// this changes nothing at all (dpr is already ≥2); on 1× the canvas is drawn at
// double resolution and the browser downsamples it, which is exactly what a
// retina panel does in hardware. Same artwork, same tuning - just enough pixels
// to show it everywhere.
const MIN_RENDER_SCALE = 2;
function renderScale() {
  return Math.max(window.devicePixelRatio || 1, MIN_RENDER_SCALE);
}

// Randomly choose a glyph from the given band's row (clamped to a valid band).
// This randomness per-frame is what creates the flicker.
function pickChar(band) {
  const arr = CHARS[Math.min(band, BANDS - 1)];
  return arr[Math.floor(Math.random() * arr.length)];
}

// Opacity for a band: nearest band ~0.9, fading linearly outward. Math.max keeps
// it from going negative on the outermost bands.
function alphaForBand(band) {
  return Math.max(0, 0.9 - band * 0.135);
}

// A cell's colour depends ONLY on its band, so build the seven rgba() strings
// once here instead of re-templating one per cell per frame. The halo is ~1,800
// cells, so the old inline version allocated ~1,800 strings (plus 1,800
// .toFixed() calls) every single frame for seven distinct results.
const BAND_FILL = Array.from({ length: BANDS }, (_, band) => {
  const g = Math.max(0, 100 - band * 12);
  const b = Math.max(0, 40 - band * 7);
  return `rgba(255,${g},${b},${alphaForBand(band).toFixed(3)})`;
});

// Paint at 30fps rather than at the monitor's refresh rate. Nothing in the halo
// moves or tweens - cells just swap glyphs a couple of times a second - so it
// looks identical at 30, while fillText is the most expensive 2D canvas op there
// is and we issue one per cell per frame. On a 144Hz panel this is ~5x less work.
const FRAME_MS = 1000 / 30;

// How long a cell keeps its glyph before re-rolling. This used to be a frame
// count (20-70 frames), which made the shimmer run 2.4x faster on a 144Hz screen
// than on a 60Hz one; in milliseconds it reads the same on every display.
const FLICKER_MIN_MS = 333;
const FLICKER_VAR_MS = 833;

// Props: cardRef (the card to hug), wrapRef (its positioned container - our
// coordinate origin), className (canvas class from the parent).
export default function AsciiHalo({ cardRef, wrapRef, className }) {
  const canvasRef = useRef(null); // our own <canvas> element
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    // Read the current DOM nodes out of the refs. `cardRef?.current` guards
    // against the prop being undefined.
    const card = cardRef?.current;
    const wrap = wrapRef?.current;
    const cvs = canvasRef.current;
    // If anything isn't mounted yet, bail (no cleanup needed).
    if (!card || !wrap || !cvs) return;

    // These live in the effect's closure (not React state) because only the
    // animation loop touches them - changing them shouldn't trigger re-renders.
    let cells = []; // the grid of {x,y,band,char,timer} cells to draw
    let animId; // current requestAnimationFrame id (for cancellation)
    let lastFrame = 0; // rAF timestamp of the last PAINTED frame (throttle clock)

    // Pause the flicker loop while the halo is off-screen
    let inView = true;
    const io = new IntersectionObserver(
      (entries) => {
        // `entries[0]?.isIntersecting ?? true`: read the first entry's visibility,
        // defaulting to true if it's somehow missing.
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0 },
    );
    io.observe(cvs);

    // rebuild(): (re)compute the canvas size/position and the grid of cells. Runs
    // on setup and on window resize (card can move/resize).
    function rebuild() {
      // Measure the wrapper and card in viewport coordinates.
      const wRect = wrap.getBoundingClientRect();
      const cRect = card.getBoundingClientRect();

      // Position the canvas over the card+halo area, RELATIVE to the wrapper
      // (subtract the wrapper's origin). We expand by HALO on all sides.
      const left = cRect.left - wRect.left - HALO;
      const top = cRect.top - wRect.top - HALO;
      const width = cRect.width + HALO * 2;
      const height = cRect.height + HALO * 2;

      // CSS size (layout px).
      cvs.style.left = left + "px";
      cvs.style.top = top + "px";
      cvs.style.width = width + "px";
      cvs.style.height = height + "px";

      // Size the internal bitmap by the render scale (dpr, floored at 2 - see
      // renderScale) so the glyphs get enough device pixels to resolve, then scale
      // the drawing context by the same factor (see draw) to keep coordinates in
      // CSS px.
      const scale = renderScale();
      cvs.width = Math.round(width * scale);
      cvs.height = Math.round(height * scale);

      // The card's rectangle within the canvas's own coordinate space (the card
      // starts HALO px in from the canvas edges).
      const cx1 = HALO,
        cy1 = HALO;
      const cx2 = HALO + cRect.width;
      const cy2 = HALO + cRect.height;

      cells = [];
      // How many CELL-sized columns/rows fit across the canvas.
      const cols = Math.ceil(width / CELL);
      const rows = Math.ceil(height / CELL);

      // Walk every grid cell. Nested for-loops = one iteration per (row, col).
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          // Centre point of this cell in canvas coords.
          const px = col * CELL + CELL / 2;
          const py = row * CELL + CELL / 2;
          // Distance from the cell to the nearest edge of the card RECTANGLE
          // (not a single point). Math.max(cx1 - px, 0, px - cx2) gives 0 when the
          // cell is horizontally inside the card, else the distance to the nearer
          // vertical edge. Same idea vertically. Together they form the shortest
          // distance from the point to the rectangle.
          const dx = Math.max(cx1 - px, 0, px - cx2);
          const dy = Math.max(cy1 - py, 0, py - cy2);
          const dist = Math.sqrt(dx * dx + dy * dy); // Pythagoras > straight-line distance
          // Skip cells basically on the card edge (dist<=1) or beyond the halo.
          if (dist <= 1 || dist > HALO) continue;
          // Map distance > band index (0 nearest … BANDS-1 farthest).
          const band = Math.min(Math.floor((dist / HALO) * BANDS), BANDS - 1);
          // Store the cell. `timer` is a random countdown controlling when this
          // cell next re-randomises its glyph (staggered so they don't all flip
          // together).
          cells.push({
            x: px,
            y: py,
            band,
            char: pickChar(band),
            timer: Math.random() * (FLICKER_MIN_MS + FLICKER_VAR_MS),
          });
        }
      }
    }

    // -- The flicker render loop --
    // draw() re-schedules itself each frame. When off-screen it early-returns
    // (skips drawing) but keeps the loop alive so it resumes instantly on scroll.
    function draw(now) {
      animId = requestAnimationFrame(draw);
      if (!inView) return;
      // Throttle to FRAME_MS. `now` is the rAF timestamp (undefined on the very
      // first, manual call - hence the || 0, which simply skips that one frame).
      const t = now || 0;
      const elapsed = t - lastFrame;
      if (elapsed < FRAME_MS) return;
      lastFrame = t;
      // Clamp the delta we feed the flicker timers. Coming back from a hidden
      // tab, or off-screen, `elapsed` can be seconds - unclamped that would
      // expire every cell in the same frame and blink the whole halo at once.
      const dt = Math.min(elapsed, 100);
      const scale = renderScale();
      const ctx = cvs.getContext("2d"); // the 2D drawing API for this canvas
      // setTransform(scale,0,0,scale,0,0): scale all subsequent drawing so we can
      // keep working in CSS pixels while the bitmap is oversampled.
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, cvs.width / scale, cvs.height / scale); // wipe last frame
      ctx.font = `${CELL}px 'Courier New',monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // .forEach() here loops through each cell to DRAW it (a side effect) - we're
      // not building a new array, so forEach (not map) is the right choice.
      cells.forEach((c) => {
        // Count this cell down by the elapsed milliseconds; when it hits 0, pick
        // a new glyph and reset to a random interval > the shimmering flicker.
        c.timer -= dt;
        if (c.timer <= 0) {
          c.char = pickChar(c.band);
          c.timer = FLICKER_MIN_MS + Math.random() * FLICKER_VAR_MS;
        }
        // Colour = orange, fading to darker/less-saturated in farther bands.
        ctx.fillStyle = BAND_FILL[c.band];
        ctx.fillText(c.char, c.x, c.y);
      });
    }

    // Delay setup by 250ms so the card's layout (fonts, reveal transitions) has
    // settled before we measure it - measuring too early gives wrong positions.
    const timer = setTimeout(() => {
      rebuild();
      if (reduceMotion) {
        // Single static frame - no flicker loop
        // For reduced-motion users we draw the halo ONCE (no requestAnimationFrame
        // loop), so the effect exists but nothing animates.
        const scale = renderScale();
        const ctx = cvs.getContext("2d");
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.font = `${CELL}px 'Courier New',monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        cells.forEach((c) => {
          ctx.fillStyle = BAND_FILL[c.band];
          ctx.fillText(c.char, c.x, c.y);
        });
      } else {
        draw(); // start the animation loop
      }
      window.addEventListener("resize", rebuild); // re-measure on resize
      watchDpr();
    }, 250);

    // Dragging the window between a 4K and a 1080p monitor changes
    // devicePixelRatio WITHOUT firing a resize event, which would leave the
    // bitmap at the old scale. A `(resolution: Ndppx)` media query stops matching
    // the moment dpr changes, so re-arm it on every change and rebuild.
    let dprQuery = null;
    function onDprChange() {
      rebuild();
      watchDpr();
    }
    function watchDpr() {
      if (dprQuery) dprQuery.removeEventListener("change", onDprChange);
      dprQuery = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      dprQuery.addEventListener("change", onDprChange);
    }

    // CLEANUP: cancel the pending setTimeout, stop the rAF loop, disconnect the
    // observer, and remove the resize listener. Prevents leaks / drawing into a
    // torn-down canvas. Runs on unmount or before the effect re-runs (deps below).
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(animId);
      io.disconnect();
      window.removeEventListener("resize", rebuild);
      if (dprQuery) dprQuery.removeEventListener("change", onDprChange);
    };
    // Deps: re-run if the refs change identity or the reduce-motion preference
    // flips (so we switch between the animated loop and the single static frame).
  }, [cardRef, wrapRef, reduceMotion]);

  // The canvas is absolutely positioned (placed by rebuild) and ignores pointer
  // events so it never blocks clicks on the card beneath it.
  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ position: "absolute", pointerEvents: "none", zIndex: 2 }}
    />
  );
}
