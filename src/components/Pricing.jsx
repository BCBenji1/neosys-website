// --
// Pricing.jsx - the pricing section. Renders three plan cards from PRICING_PLANS,
// with several visual flourishes layered behind/around them: an Aurora WebGL
// backdrop, a per-card PricingGraph, and an AsciiHalo aura around the top tier.
// --

import { Suspense, lazy, useCallback, useMemo, useRef, useState } from "react";
import {
  PRICING_PLANS,
  PRICING_HEADER,
  PRICING_PLANS_MOBILE_ORDER,
} from "../data/siteData";
import { useIsMobile } from "../hooks/useIsMobile";
import { useReveal } from "../hooks/useReveal";

import TitleLines from "./TitleLines";
import styles from "./Pricing.module.css";

// Aurora is CODE-SPLIT, exactly as Hero.jsx splits Wisps, and for the same
// reason: it is the site's second `ogl` importer.
//
// This used to be a plain `import Aurora from "./Aurora"`, which quietly undid
// the mobile gating everywhere else in this file. Not mounting <Aurora> saves
// the WebGL context and the render loop, but a STATIC import is resolved by the
// bundler, not by `isMobile` - Pricing is imported by App, so `ogl` became a
// hard dependency of the main chunk and every phone downloaded its 44 kB to run
// zero canvases. (Hero's lazy Wisps was doing its job; it was simply not the
// only door into the library.) Deferring it here is what actually keeps `ogl`
// off the mobile critical path.
//
// If a third `ogl` importer is ever added, lazy-load that one too - one static
// importer anywhere is enough to pull the whole library back into the main
// chunk for everybody.
const Aurora = lazy(() => import("./Aurora"));
// Same treatment for the other two canvases in this section, and for the same
// reason as Aurora: both are already gated on !isMobile at their render sites,
// but a STATIC import is resolved by the bundler, not by that gate - so every
// phone was downloading and parsing two canvas renderers it would never mount.
// They are also below the fold on desktop, so the extra round trip costs
// nothing a visitor can see. 2026-09-19 audit §8.
const AsciiHalo = lazy(() => import("./AsciiHalo"));
const PricingGraph = lazy(() => import("./PricingGraph"));

// Map plan names to graph tiers - more expensive plan = richer visualization.
// A plain lookup object: PLAN_TIER["Professional"] === "pro". Used below to tell
// each PricingGraph how elaborate to draw itself. Keyed by name, so it is
// unaffected by the order the cards appear in.
const PLAN_TIER = {
  Starter: "starter",
  Professional: "pro",
  Enterprise: "enterprise",
};
export default function Pricing({ onDemoClick }) {
  const ref = useReveal(); // section scroll-in reveal
  // Two refs used to position the AsciiHalo relative to the Enterprise card:
  const wrapRef = useRef(null); // the cards container (the halo's coordinate space)
  const haloCardRef = useRef(null); // the specific card the halo should hug

  // ≤900px: the Aurora/halo/card-graph canvases are NOT MOUNTED (no WebGL on
  // phones) and .pricingCards becomes a scroll-snap carousel - one swipe moves
  // exactly one card (scroll-snap-stop: always in Pricing.module.css). The dots
  // below just mirror the scroll position and offer tap-to-jump.
  const isMobile = useIsMobile();
  const [activeCard, setActiveCard] = useState(0);
  const scrollRafRef = useRef(0);

  // The cards, in the order THIS viewport should read them. Desktop keeps the
  // authored order (Enterprise centred in the grid); mobile re-sequences into a
  // price ladder, because a carousel is a sequence and has no middle to
  // emphasise - see PRICING_PLANS_MOBILE_ORDER in siteData.js.
  //
  // Reordering the JSX rather than applying CSS `order` is deliberate: `order`
  // moves boxes but leaves DOM order alone, so the dots, the tab sequence and
  // the screen-reader reading order would all still follow the desktop array
  // and disagree with what is on screen. Everything below renders from `plans`,
  // so there is exactly one order per viewport.
  const plans = useMemo(() => {
    if (!isMobile) return PRICING_PLANS;
    return PRICING_PLANS_MOBILE_ORDER.map((name) => {
      const plan = PRICING_PLANS.find((p) => p.plan === name);
      if (!plan) {
        // A rename upstream should be loud, not a silently shorter carousel.
        console.warn(
          `PRICING_PLANS_MOBILE_ORDER names "${name}", which is not in PRICING_PLANS.`,
        );
      }
      return plan;
    }).filter(Boolean);
  }, [isMobile]);

  // Map scroll progress > card index for the dots. Progress-based (not
  // width-based) so the side padding and gaps don't need to be accounted for.
  // rAF-throttled: scroll fires continuously; one state check per frame is plenty.
  const handleCarouselScroll = useCallback(() => {
    cancelAnimationFrame(scrollRafRef.current);
    scrollRafRef.current = requestAnimationFrame(() => {
      const el = wrapRef.current;
      if (!el) return;
      const range = el.scrollWidth - el.clientWidth;
      if (range <= 0) return;
      setActiveCard(Math.round((el.scrollLeft / range) * (plans.length - 1)));
    });
  }, [plans.length]);

  // Tap a dot > smooth-scroll to that card's snap position; CSS snap settles it.
  const scrollToCard = useCallback((i) => {
    const el = wrapRef.current;
    if (!el) return;
    const range = el.scrollWidth - el.clientWidth;
    el.scrollTo({
      left: (range * i) / (plans.length - 1),
      behavior: "smooth",
    });
  }, [plans.length]);

  return (
    <section id="pricing" aria-labelledby="pricing-title" className={`${styles.pricing} reveal`} ref={ref}>
      {/* Decorative WebGL backdrop. aria-hidden hides it from screen readers since
          it's purely visual. Props tune the aurora's colours/motion. */}
      {!isMobile && (
      <div className={styles.auroraBg} aria-hidden="true">
        {/* fallback={null}: the aurora is decorative, so an empty backdrop
            while the chunk arrives is the correct intermediate state. */}
        <Suspense fallback={null}>
        <Aurora
          // Do not add opacity to colors, it breaks it
          colorStops={["#451400", "#150600", "#ff6428"]}
          blend={0.5}
          // amplitude also scales brightness - keep at 1 and use noiseFreq to
          // restore spike sharpness lost to the 55%-height compression
          amplitude={1}
          noiseFreq={3}
          speed={0.5}
        />
        </Suspense>
      </div>
      )}

      <div className={styles.pricingHeader}>
        <p className="section-eyebrow">{PRICING_HEADER.eyebrow}</p>
        <h2 id="pricing-title" className="section-title">
          <TitleLines lines={PRICING_HEADER.titleLines} />
        </h2>
      </div>

      <div
        className={styles.pricingCards}
        ref={wrapRef}
        onScroll={isMobile ? handleCarouselScroll : undefined}
      >
        {/* ASCII halo wraps the popular card (Enterprise) - the top tier gets
            the aura. It receives both refs as props so it can measure where that
            card sits inside the wrapper and draw its glow around it. */}
        {!isMobile && (
          <Suspense fallback={null}>
            <AsciiHalo
              cardRef={haloCardRef}
              wrapRef={wrapRef}
              className={styles.haloCanvas}
            />
          </Suspense>
        )}

        {/* Render each plan card. */}
        {plans.map((plan) => (
          <div
            key={plan.plan}
            // Build the className by concatenating the base class with a
            // conditional modifier class (a ternary that yields either a module
            // class or ""). This is the standard way to toggle CSS classes by
            // data in React. The glow border, badge and halo all follow the
            // `popular` flag in PRICING_PLANS - no plan name is hard-coded here.
            className={`${styles.pricingCard} ${
              plan.popular ? `${styles.popular} ${styles.haloCard}` : ""
            }`}
            // Attach haloCardRef ONLY to the popular card (null for the others),
            // so AsciiHalo knows which card to hug.
            ref={plan.popular ? haloCardRef : null}
          >
            {/* Faint data-flow graph - sophistication scales with the tier.
                PLAN_TIER[plan.plan] ?? "starter": look up the tier, defaulting
                to "starter" if somehow not found (nullish coalescing). */}
            {!isMobile && (
              <Suspense fallback={null}>
                <PricingGraph tier={PLAN_TIER[plan.plan] ?? "starter"} />
              </Suspense>
            )}

            {/* && SHORT-CIRCUIT render: if the left side is true, render the
                right side; if false, render nothing. So the badge appears only
                on the popular card. */}
            {plan.popular && (
              <div className={styles.popularBadge}>{PRICING_HEADER.popularBadge}</div>
            )}
            <div className={styles.pricingPlan}>{plan.plan}</div>
            <div
              className={`${styles.pricingPrice} ${plan.customPrice ? styles.customPrice : ""}`}
            >
              {/* Ternary choosing how to show the price: a customPrice plan
                  prints the raw text ("Custom"); the others show a superscript
                  "$" before the number. The <>...</> fragment groups the two
                  nodes since a ternary branch must be a single expression. */}
              {plan.customPrice ? (
                plan.price
              ) : (
                <>
                  <sup>$</sup>
                  {plan.price}
                </>
              )}
            </div>
            <div className={styles.pricingPeriod}>{plan.period}</div>
            <div className={styles.pricingDivider} />
            <ul className={styles.pricingFeatures}>
              {/* One <li> per feature string; index key is fine (static list). */}
              {plan.features.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
            <button
              className={styles.pricingCta}
              // A customPrice plan routes to the 'sales' modal copy;
              // everything else opens the 'demo' copy.
              onClick={() => onDemoClick?.(plan.customPrice ? "sales" : "demo")}
            >
              {plan.cta}
            </button>
          </div>
        ))}
      </div>

      {/* Carousel pagination - mobile only (the carousel itself only exists
          ≤900px; on desktop the cards are a 3-column grid with no scrolling). */}
      {isMobile && (
        <div className={styles.carouselDots}>
          {plans.map((plan, i) => (
            <button
              key={plan.plan}
              className={`${styles.carouselDot} ${
                activeCard === i ? styles.carouselDotOn : ""
              }`}
              onClick={() => scrollToCard(i)}
              aria-label={`Show ${plan.plan} plan`}
              aria-current={activeCard === i}
            />
          ))}
        </div>
      )}
    </section>
  );
}
