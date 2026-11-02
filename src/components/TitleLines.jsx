// --
// TitleLines.jsx - renders a data-file headline (an array of lines, e.g.
// HERO_COPY.titleLines in siteData.js) with a <br /> between the lines.
//
// The " " before each <br /> is deliberate: a <br /> is not a space, so without
// it screen readers, copy-paste and search snippets read "RUN YOURAGENCY".
// --

import { Fragment } from "react";

export default function TitleLines({ lines }) {
  return lines.map((line, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          {" "}
          <br />
        </>
      )}
      {line}
    </Fragment>
  ));
}
