// --
// AdCard.jsx - one small "data card" that floats next to a hero graph node and
// appears on hover. It's a dumb presentational component: it just renders the
// title/body/strong text it's handed and positions itself via an inline style.
// --

import { forwardRef } from 'react'
import styles from './AdCard.module.css' // styles.adCard ↔ .adCard in AdCard.module.css

/**
 * AdCard - a hover-revealed data card attached to one hero graph node.
 * Content + placement come from that node's `card` object in heroGraph.js.
 * Hero.jsx toggles the global 'near' / 'close' classes by cursor proximity.
 */
// forwardRef: normally a `ref` passed to a component can't reach the inner DOM
// node - refs aren't a normal prop. forwardRef wraps the component so a parent
// (Hero) CAN pass a ref through to the underlying <div>. WHY: Hero needs direct
// DOM handles to these cards to measure/position them and toggle proximity
// classes imperatively, which is faster than routing every position through
// React state on each mouse move.
// The function signature destructures props { style, title, body, strong } as the
// first argument and receives the forwarded `ref` as the SECOND argument.
// `pinned` - the Products overview reuses these cards, but there they aren't
// cursor-revealed: they animate in on a stagger and stay put. The variant turns
// off the hidden resting state (and the touch-device hide, which only makes
// sense for a hover-only affordance). `className` lets that caller layer its own
// positioning/animation class on top.
const AdCard = forwardRef(function AdCard(
  { style, title, body, strong, pinned, className = '' },
  ref,
) {
  return (
    // ref attaches to this div (so Hero can reach it). `style` is an inline-style
    // object (positioning the card) passed straight through from the parent.
    <div
      ref={ref}
      className={`${styles.adCard} ${pinned ? styles.pinned : ''} ${className}`}
      style={style}
    >
      <b>{title}</b>
      {/* {body} injects the body text/JSX expression into the markup. */}
      {body}
      <br />
      <strong>{strong}</strong>
    </div>
  )
})

export default AdCard
