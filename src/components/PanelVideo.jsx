// --
// PanelVideo.jsx - looped footage of the real software, standing in for a drawn
// MockupPanel. MockupPanel / MockupPanelMobile render this INSTEAD of their fake
// screenshot whenever productsData.js sets a video for that module/step (see
// getPanelVideo there for the { src, poster } shape and the override rules).
//
// Behaviour, per the canvas/animation convention in CLAUDE.md:
//   • muted + playsInline - the only combination browsers (iOS included) will
//     autoplay, and the clips have no sound worth hearing anyway.
//   • plays only while on screen, pauses when scrolled away or the modal step
//     changes, so off-screen clips cost no decoding.
//   • prefers-reduced-motion: no autoplay. The poster shows, with native
//     controls so the visitor can still choose to play it.
// --

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import styles from "./PanelVideo.module.css";

export default function PanelVideo({ video, label }) {
  const ref = useRef(null);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        // play() returns a promise that rejects if the browser refuses
        // autoplay (e.g. data saver). The poster simply stays up; nothing to do.
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.pause();
    };
  }, [reduceMotion, video.src]);

  return (
    <div className={styles.frame}>
      <video
        // key: a new src REMOUNTS the element, so the next step's clip starts
        // from its first frame instead of inheriting the old playback position.
        key={video.src}
        ref={ref}
        className={styles.video}
        src={video.src}
        poster={video.poster}
        muted
        loop
        playsInline
        preload={reduceMotion ? "none" : "metadata"}
        controls={reduceMotion}
        aria-label={label}
      />
    </div>
  );
}
