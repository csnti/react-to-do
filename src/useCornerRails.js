import { useLayoutEffect } from "react";

/* The theme control is position: fixed, so the page cannot see how wide it is
   — and its width is not something CSS can predict. A browser's minimum font
   size (an accessibility setting a page cannot read) renders the control's
   9.5px labels at, say, 18px, which makes it about 75px wider than its
   stylesheet numbers. A fixed rail reservation therefore fails for exactly
   those readers: the control grows left over the card.

   So measure the real box and publish its rail as a CSS variable. The card is
   then laid out inside that rail by plain flow, and when the room left for it
   falls below MIN_CARD the page stays in its stacked layout instead of
   squeezing the card. Both happen in a layout effect, before the first paint,
   so there is no flash of the wrong arrangement. Without the attribute (no JS,
   first render) the page is stacked — the safe arrangement.

   The rail is used on BOTH sides even though only the right one holds a
   control: equal gutters are what keep the card centred on the window, and an
   asymmetric pair would visibly push it off centre.

   The csnti.net link is not part of this. It sits at the foot of the document
   in normal flow, so it can never overlap the card and needs no reservation. */

const GUTTER = 28; // the control's inset from the viewport edge (csnti.net's)
const AIR = 16; // space between the control and the card
const MIN_CARD = 480; // narrowest card the corner layout will put up with

export default function useCornerRails(themeRef) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const theme = themeRef.current;
    if (!theme) return undefined;

    const apply = () => {
      const rail = theme.getBoundingClientRect().width + GUTTER + AIR;
      root.style.setProperty("--rail", `${rail}px`);
      /* html reserves its scrollbar gutter on both edges so the card centres on
         the window (see index.css). That gutter insets everything in flow,
         including the page footer, whose 28px belongs to the window — publish
         the real inset so CsntiLink.css can step back over it. Reading body's
         own left edge measures it without guessing the scrollbar's width and
         without a feedback loop: the footer's margin cannot move body. */
      root.style.setProperty(
        "--scroll-gutter",
        `${document.body.getBoundingClientRect().left}px`
      );
      const room = root.clientWidth - 2 * rail;
      if (room >= MIN_CARD) {
        root.setAttribute("data-rails", "");
      } else {
        root.removeAttribute("data-rails");
      }
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(theme);
    window.addEventListener("resize", apply);
    /* the measured width depends on which fonts actually ended up loading */
    let live = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => live && apply()).catch(() => {});
    }

    return () => {
      live = false;
      observer.disconnect();
      window.removeEventListener("resize", apply);
      root.removeAttribute("data-rails");
    };
  }, [themeRef]);
}
