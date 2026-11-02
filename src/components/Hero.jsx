import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { HERO_NODES } from "../data/heroGraph";
import { HERO_COPY } from "../data/siteData";
import { useIsMobile } from "../hooks/useIsMobile";
import AdCard from "./AdCard";
import NodeCanvas from "./NodeCanvas";
import TitleLines from "./TitleLines";
import { trackButtonGlow } from "../utils/buttonGlow";
import styles from "./Hero.module.css";

// React.lazy + a dynamic import() = CODE SPLITTING: Wisps (and the ogl WebGL lib
// it pulls in) is compiled into its OWN bundle chunk that only downloads when this
// component actually renders it, keeping the initial page load light. Anything
// lazy-loaded must be wrapped in <Suspense> (see the JSX below), which shows a
// fallback while the chunk is still arriving.
const Wisps = lazy(() => import("./Wisps"));

// Proximity thresholds in pixels. A card is fully shown ("close") within CLOSE of
// its node, partially faded in ("near") between CLOSE and NEAR, hidden beyond NEAR.
const NEAR = 200;
const CLOSE = 90;

/**
 * Hero - headline + the data-flow graph.
 *
 * Node positions, labels AND hover cards all come from HERO_NODES
 * (src/data/heroGraph.js): one object per node, so each card stays mapped to
 * its node. NodeCanvas reports pixel/fraction centres via onCentresUpdate;
 * cards are pinned to those centres and revealed by cursor proximity to their
 * node. All packets converge into the single anchor node (INVOICE, ANCHOR_INDEX).
 */
// `onDemoClick` is a prop passed down from App - the callback that opens the demo
// modal. Hero doesn't own that state; it just triggers it (state lifted up to App).
export default function Hero({ onDemoClick }) {
  // ≤900px: the graph, wisps and hover cards are NOT MOUNTED at all (not merely
  // hidden) - no WebGL context, no canvas loop, and the lazy ogl chunk is never
  // downloaded. The section is copy + CTAs only on phones: the static highlight
  // cards that used to stand in for the graph were removed 2026-09-06 - they read
  // as three unexplained numbers with no graph to anchor them.
  const isMobile = useIsMobile();
  // A cluster of refs. Refs hold mutable values that survive re-renders WITHOUT
  // causing one when changed - perfect for DOM nodes and fast-changing scratch data.
  const heroRef = useRef(null); // the <section> DOM node (for getBoundingClientRect)
  const cardRefs = useRef({}); // map of {index: cardDOMNode}, filled by ref callbacks
  const rafRef = useRef(0); // current requestAnimationFrame id, so we can cancel it
  // Hero-relative cursor position, shared BY REFERENCE with NodeCanvas so there's
  // only one mousemove listener (and one getBoundingClientRect per move). Passing a
  // ref lets both components read the same live value without prop-drilling state.
  const cursorRef = useRef({ mx: -999, my: -999 });
  // Cached bounding rect of the hero. Reading getBoundingClientRect() on every
  // mousemove forces a synchronous layout; instead we measure once and refresh only
  // on scroll/resize (the two things that actually move the hero).
  const heroRectRef = useRef(null);
  // nodeCentres is STATE (not a ref) because the card <div>s need to RE-RENDER with
  // new positions when the canvas reports centres. centresRef mirrors the same data
  // for the mousemove handler to read synchronously without depending on render.
  const [nodeCentres, setNodeCentres] = useState([]);
  const centresRef = useRef([]);

  // useCallback MEMOIZES this function so it keeps the same identity across renders
  // (empty deps [] = never recreated). That matters because it's passed as a prop to
  // NodeCanvas, whose effect lists it as a dependency - a fresh function each render
  // would needlessly re-run that effect. It writes the centres to BOTH the ref (for
  // the handler) and state (`[...centres]` = a new array so React sees a change).
  const handleCentresUpdate = useCallback((centres) => {
    centresRef.current = centres;
    setNodeCentres([...centres]);
  }, []);

  // Build the inline-style object that pins a card over its node. Returns an
  // absolute position from the node's fractional coords (fx/fy as %), plus the
  // per-card nudge. `{ offsetX = 1, ... } = node.card` destructures WITH DEFAULTS
  // so cards that omit those fields still get sensible values. The CSS `calc()`
  // combines a percentage with a pixel offset. Memoized with [nodeCentres] so it's
  // only rebuilt when the positions actually change.
  const cardStyle = useCallback(
    (node, i) => {
      const centre = nodeCentres[i];
      if (!centre || !node.card) return { opacity: 0, pointerEvents: "none" }; // not ready > hide
      const { offsetX = 1, offsetY = 0, offsetPx = 14 } = node.card;
      return {
        left: `calc(${centre.fx * 100}% + ${offsetX * offsetPx}px)`,
        top: `calc(${centre.fy * 100}% + ${offsetY * offsetPx}px)`,
        transform: "none",
      };
    },
    [nodeCentres],
  );

  // Fires on every mousemove over the hero. Converts the page cursor coords to
  // hero-relative pixels and stores them in the shared ref (which NodeCanvas reads).
  // Then it reveals/fades cards by proximity. Two performance notes:
  //  1. It writes card opacity/classes DIRECTLY to the DOM (el.style / el.classList)
  //     instead of React state - mousemove fires dozens of times/sec and re-rendering
  //     that often would be janky; imperative DOM writes here are the deliberate choice.
  //  2. It THROTTLES the work with requestAnimationFrame: cancel any pending frame and
  //     schedule one, so the expensive per-node loop runs at most once per repaint.
  const handleHeroMouseMove = useCallback((e) => {
    const hero = heroRef.current;
    if (!hero) return;
    const hr = heroRectRef.current || hero.getBoundingClientRect();
    const mx = e.clientX - hr.left; // page X > hero-relative X
    const my = e.clientY - hr.top;
    cursorRef.current.mx = mx;
    cursorRef.current.my = my;

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const centres = centresRef.current;
      HERO_NODES.forEach((node, i) => {
        if (!node.card) return; // skip feed nodes (no card)
        const el = cardRefs.current[i];
        const c = centres[i];
        if (!el || !c) return;
        const distPx = Math.hypot(mx - c.cx, my - c.cy); // cursor>node distance
        el.classList.remove("near", "close");
        if (distPx < CLOSE) {
          // very close > fully shown
          el.classList.add("close");
          el.style.opacity = ""; // clear inline > let CSS class win
        } else if (distPx < NEAR) {
          // mid-range > fade proportionally
          el.classList.add("near");
          // Opacity ramps from ~0.82 at CLOSE down to 0.35 at NEAR: the inner term
          // is 1 at the CLOSE edge and 0 at the NEAR edge, scaled by 0.47 + a 0.35 floor.
          el.style.opacity = (
            0.35 +
            (1 - (distPx - CLOSE) / (NEAR - CLOSE)) * 0.47
          ).toFixed(2);
        } else {
          el.style.opacity = ""; // far > hidden (CSS default)
        }
      });
    });
  }, []);

  // On mouse-leave, park the cursor off-screen (so NodeCanvas dims its glow) and
  // reset every card to its resting state. `Object.values(cardRefs.current)` turns
  // the {index: node} map into an array of the DOM nodes to iterate.
  const handleHeroMouseLeave = useCallback(() => {
    cursorRef.current.mx = -999;
    cursorRef.current.my = -999;
    cancelAnimationFrame(rafRef.current);
    Object.values(cardRefs.current).forEach((el) => {
      if (!el) return;
      el.classList.remove("near", "close");
      el.style.opacity = "";
    });
  }, []);

  // Scroll to the Products section. No-arg scrollIntoView inherits the page's
  // CSS `scroll-behavior: smooth` (globals.css), which a prefers-reduced-motion
  // media query flips back to an instant jump.
  const scrollToProducts = useCallback(() => {
    document.getElementById("products")?.scrollIntoView();
  }, []);

  // Measure the hero rect once on mount, then refresh it on scroll/resize instead of
  // on every mousemove. Listeners are passive (they never preventDefault) so they
  // don't block scrolling.
  useEffect(() => {
    const measure = () => {
      heroRectRef.current = heroRef.current?.getBoundingClientRect() ?? null;
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    // The hero <section>. ref wires the DOM node to heroRef; the two onMouse*
    // handlers attach our proximity logic. `className={styles.hero}` maps to the
    // `.hero` class in Hero.module.css (CSS Modules give each class a unique name).
    <section
      id="hero"
      aria-labelledby="hero-title"
      className={styles.hero}
      ref={heroRef}
      onMouseMove={handleHeroMouseMove}
      onMouseLeave={handleHeroMouseLeave}
    >
      {/* Wisps - anchored under the INVOICE node (cx:0.745, cy:0.82)
          via .wispsWrap in Hero.module.css. Every packet converges here.
          <Suspense fallback={null}> renders nothing while the lazy ogl chunk
          loads, then swaps in the wisps once they're ready. */}
      {!isMobile && (
        <div className={styles.wispsWrap} aria-hidden="true">
          <Suspense fallback={null}>
            {/* Props tune the wisps; the offset props position the wisp field. */}
            <Wisps
              color="#ff6428"
              horizontalOffset={0}
              verticalOffset={-0.25}
              wispScale={1.5}
              wispDensity={2.2}
              wispIntensity={4.5}
              wispSpeed={12}
            />
          </Suspense>
        </div>
      )}

      {/* Hover data cards - one per graph node, pinned to that node. `.map` renders
          the list; the ternary `node.card ? <AdCard/> : null` skips feed nodes that
          have no card (returning null renders nothing for that slot). */}
      {!isMobile && (
      <div className={styles.heroBg} aria-hidden="true">
        {HERO_NODES.map((node, i) =>
          node.card ? (
            <AdCard
              key={i} // stable list key (index is fine - fixed order)
              // REF CALLBACK: React calls this with the mounted DOM node (or null on
              // unmount). We stash each card by index so the mousemove handler can
              // reach it imperatively. This is how you collect refs to a LIST of items.
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              {...node.card} // SPREAD: pass every field of node.card as a prop
              style={cardStyle(node, i)}
            />
          ) : null,
        )}
      </div>
      )}

      {/* Hero copy */}
      <div className={styles.heroLeft}>
        <p className={styles.heroEyebrow}>{HERO_COPY.eyebrow}</p>
        {/* All hero copy is HERO_COPY in siteData.js; titleEm is the accent line. */}
        <h1 id="hero-title" className={styles.heroTitle}>
          <TitleLines lines={HERO_COPY.titleLines} />{" "}
          <br />
          <em>{HERO_COPY.titleEm}</em>
        </h1>
        <p className={styles.heroSub}>{HERO_COPY.sub}</p>
        <div className={styles.heroActions}>
          {/* Primary CTA: onClick calls the App-provided prop to open the demo modal;
              onMouseMove drives a cursor-following glow effect. Note className is a
              PLAIN string ("btn-primary") - these are global button styles from
              globals.css, not a CSS Module, so no `styles.` prefix. */}
          <button
            className="btn-primary"
            onClick={onDemoClick}
            onMouseMove={trackButtonGlow}
          >
            {HERO_COPY.primaryCta}
          </button>
          <button className="btn-ghost" onClick={scrollToProducts}>
            {HERO_COPY.secondaryCta}
          </button>
        </div>
      </div>

      {/* Node graph canvas - data flows into the single anchor node. We pass the
          shared cursorRef (so it reads live cursor pos) and the memoized centres
          callback (so it can report node pixel positions back up to us). */}
      {!isMobile && (
        <NodeCanvas cursorRef={cursorRef} onCentresUpdate={handleCentresUpdate} />
      )}
    </section>
  );
}
