// Chevron affordance for action buttons. Drawn as an inline SVG rather than a
// text arrow glyph: it scales with the button's font-size (width/height in em)
// and the path is symmetric about the vertical centre, so the button's existing
// flex `align-items: center` keeps it optically centred against the label.
// `dir` flips it for back/previous controls.
export default function Chevron({ dir = "right", className }) {
  const d = dir === "left" ? "M15 5l-7 7 7 7" : "M8 5l7 7-7 7";
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}
