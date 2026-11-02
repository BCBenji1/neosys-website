// --
// SocialProof.jsx - the auto-scrolling "logo ticker" of client names. The names
// scroll horizontally in a seamless infinite loop at a CONSTANT speed no matter
// how many clients there are. The clever bits are (1) duplicating the list so the
// loop can wrap seamlessly and (2) computing the CSS animation duration from the
// real rendered width so speed stays constant.
// --

import { memo, useLayoutEffect, useRef } from "react";
import { CLIENTS, SOCIAL_PROOF_HEADER } from "../data/siteData";
import { useReveal } from "../hooks/useReveal";
import TitleLines from "./TitleLines";
import styles from "./SocialProof.module.css";

// Constant scroll speed regardless of client count - px of track travelled per second.
const TICKER_SPEED_PX_S = 70;

// memo: static content - never re-render on App state changes (modal toggle)
export default memo(function SocialProof() {
  const ref = useReveal(); // scroll-in reveal for the whole section
  const trackRef = useRef(null); // handle to the scrolling track element, so we can measure it

  // Repeat the client list until the track is comfortably wider than any
  // viewport, then render it twice for a seamless -50% loop.
  // Math: we want at least ~12 cells so the row overflows the screen; ceil(12 /
  // count) gives how many times to repeat, floored at 2 (we need ≥2 for looping).
  const repeats = Math.max(2, Math.ceil(12 / CLIENTS.length));
  // Array.from({length: repeats}, () => CLIENTS) makes an array of `repeats`
  // copies of the CLIENTS array (an array of arrays); .flat() then flattens it
  // into one long flat array of names.
  const track = Array.from({ length: repeats }, () => CLIENTS).flat();

  // The animation always translates -50% of the track's width, so its
  // duration must scale with that width to keep px/sec constant - otherwise
  // more clients (a wider track) means the same fixed duration covers more
  // distance, i.e. a faster-looking scroll.
  //
  // useLayoutEffect (vs useEffect): it runs SYNCHRONOUSLY after DOM mutations but
  // BEFORE the browser paints. WHY here: we're measuring layout (scrollWidth) and
  // writing a style back; doing it before paint avoids a visible flash of the
  // wrong animation speed on first render.
  useLayoutEffect(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    // Compute and apply the duration from the measured width.
    const setDuration = () => {
      // We rendered the list twice, so half the scrollWidth is one full set. The
      // animation moves exactly that far, so duration = distance / speed keeps
      // px/sec constant.
      const halfWidth = trackEl.scrollWidth / 2;
      trackEl.style.animationDuration = `${halfWidth / TICKER_SPEED_PX_S}s`;
    };

    setDuration();
    // Re-measure if the track resizes (font load, viewport change, etc.) so speed
    // stays constant.
    const observer = new ResizeObserver(setDuration);
    observer.observe(trackEl);
    return () => observer.disconnect(); // cleanup on unmount
  }, []); // empty deps: set up once on mount

  return (
    <section
      id="social-proof"
      className={`${styles.socialProof} reveal`}
      ref={ref}
      data-navband="light"
    >
      <div className={styles.spHeader}>
        <div>
          <p className="section-eyebrow">{SOCIAL_PROOF_HEADER.eyebrow}</p>
          <h2 className="section-title dark">
            <TitleLines lines={SOCIAL_PROOF_HEADER.titleLines} />
          </h2>
        </div>
        <p className={styles.spNote}>{SOCIAL_PROOF_HEADER.note}</p>
      </div>

      {/* Outer wrapper clips + fades the edges; inner track loops */}
      <div className={styles.scrollerOuter}>
        <div className={styles.scrollerTrack} ref={trackRef}>
          {/* Two IDENTICAL halves sit side by side. The CSS animation slides the
              track left by 50% (exactly one half's width) then resets - because
              the second half is a copy of the first, the reset is invisible,
              producing a seamless infinite scroll. */}
          <div className={styles.scrollerHalf}>
            {track.map((name, i) => (
              // index key is fine: the list is generated, static, never reordered.
              <span key={i} className={styles.clientCell}>
                {name}
              </span>
            ))}
          </div>
          {/* aria-hidden="true" hides this DUPLICATE half from screen readers so
              assistive tech doesn't announce every client name twice - it's purely
              a visual device for the seamless loop. */}
          <div className={styles.scrollerHalf} aria-hidden="true">
            {track.map((name, i) => (
              <span key={i} className={styles.clientCell}>
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
