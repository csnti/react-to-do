import React from "react";
import "./CsntiLink.css";

/* The "link home" at the bottom of csnti.net/cat-gallery/index.html, copied
   over as-is: the same href and rel, the same chain-link icon (18px, 1.7
   stroke, round caps and joins, aria-hidden), the same visible label, and the
   same <p class="home"> row that carries it in that page's footer.
   It sits at the foot of this page in normal flow — after the to-do card, not
   pinned to the viewport — so adding tasks pushes it further down, exactly as
   the gallery's footer is pushed down by its photo grid. */
function CsntiLink() {
  return (
    <footer className="home-foot">
      <p className="home">
        <a className="csnti" href="https://csnti.net/" rel="noopener">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          <span>https://csnti.net</span>
        </a>
      </p>
      {/* cat-gallery keeps its build stamp under this link, so its link sits a
          stamp-line + margin + body padding above the page bottom. This page
          has no credit, so an empty line in the stamp's own type reserves
          exactly the line box the stamp gets on that page — the browser's own
          font metrics rather than a guessed pixel figure — and the padding
          below it is the gallery's body padding. */}
      <p className="stamp-space" aria-hidden="true">{"\u200b"}</p>
    </footer>
  );
}

export default CsntiLink;
