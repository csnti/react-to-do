import React, { useEffect, useRef } from "react";
import "./ThemeSlider.css";

/* Palette slider, ported to React from the Night/Solarized control on
   csnti.net/index.html. It keeps the site's behaviour intact:

   - --shift (0..1) on <html> is read by every colour token in index.css, so
     moving the knob cross-fades the whole palette.
   - A click without a drag eases the knob to the opposite end over 3.7
     seconds; a drag cancels that and stops wherever the user lets go.
   - color-scheme flips past the midpoint so native widgets stay legible.
   - The value is stored under "csnti-shift", the same key the rest of
     csnti.net reads, so the visitor's choice follows them across the site.
   - The window's theme-color is kept in step with the resolved background.

   The control is fixed to the top-right corner with the same offsets
   csnti.net/index.html uses (24px from the top, 28px from the right of the
   content box), so both pages put the knob on the same x and y. */

const SHIFT_KEY = "csnti-shift";
const TRAVEL = 3700; // ms for one click to cross over

/* easeInOutQuad: unhurried at both ends, quickest through the middle */
const ease = p => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);

function ThemeSlider({ rootRef }) {
  const inputRef = useRef(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return undefined;

    const root = document.documentElement;

    /* One write per gesture rather than one per animation frame. */
    const save = v => {
      try {
        localStorage.setItem(SHIFT_KEY, String(Math.round(v)));
      } catch (e) {}
    };

    /* The browser's own chrome should follow the page: a fixed purple
       theme-color around a cream Solarized page looks like a mistake on a
       phone. body's background is the resolved blend, so read it back. */
    const meta = document.querySelector('meta[name="theme-color"]');
    let chrome = "";
    const syncChrome = () => {
      if (!meta) return;
      const c = window.getComputedStyle(document.body).backgroundColor;
      if (c && c !== chrome) meta.setAttribute("content", (chrome = c));
    };

    let raf = 0;
    let pressed = false;
    let moved = false;
    let fromX = 0;
    let fromValue = 0;
    let heading = 0;
    let turning = false;
    let gliding = false;

    const paint = v => {
      const t = v / 100;
      root.style.setProperty("--shift", t);
      root.style.colorScheme = t > 0.5 ? "light" : "dark";
      syncChrome();
    };

    const stop = () => {
      gliding = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const glide = target => {
      stop();
      heading = target;
      save(target); // the chosen end, even mid-sweep
      gliding = true;
      const from = +input.value;
      const t0 = performance.now();
      const step = now => {
        const p = Math.min(1, (now - t0) / TRAVEL);
        const v = from + (target - from) * ease(p);
        input.value = v;
        paint(v);
        if (p < 1) {
          raf = requestAnimationFrame(step);
        } else {
          raf = 0;
          gliding = false;
        }
      };
      raf = requestAnimationFrame(step);
    };

    const onPointerDown = e => {
      if (e.button) return;
      turning = !!raf; // a click during a glide turns it round
      stop();
      pressed = true;
      moved = false;
      fromX = e.clientX;
      fromValue = +input.value;
    };

    /* A click on the track moves the thumb for you: Firefox does it when the
       button is released, Chromium while it is held. Either way that value is
       not the user's, it is the click the glide is about to replace, so ignore
       it rather than letting it jump the palette and cancel the glide. Once
       the pointer has travelled the value is the user's, drag included. */
    const onInput = () => {
      if (pressed && !moved) return;
      if (gliding && !pressed) return;
      stop();
      paint(+input.value);
      save(+input.value); // a drag keeps its last value
    };

    const onPointerMove = e => {
      if (!pressed || moved) return;
      if (Math.abs(e.clientX - fromX) > 5) {
        moved = true;
        paint(+input.value);
      }
    };

    const onPointerUp = () => {
      if (!pressed) return;
      const dragged = moved;
      pressed = false;
      if (dragged) return; // the drag chose where it stops
      input.value = fromValue; // undo the track-click jump
      paint(fromValue);
      glide(turning ? (heading > 50 ? 0 : 100) : fromValue < 50 ? 100 : 0);
    };

    const onPointerCancel = () => {
      if (!pressed) return;
      pressed = false;
      if (!moved) {
        input.value = fromValue;
        paint(fromValue);
      }
    };

    /* Start where the visitor left off, whether the palette came from this
       page or from the rest of csnti.net. */
    const saved = () => {
      let v = 0;
      try {
        v = +localStorage.getItem(SHIFT_KEY);
      } catch (e) {}
      return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;
    };

    /* Back and Forward can restore this page from the browser's own cache,
       DOM and all: the palette on screen would then be the one from when the
       page was left, not the one saved since on another page. */
    const onPageShow = e => {
      if (!e.persisted) return;
      stop();
      input.value = saved();
      paint(+input.value);
    };

    input.addEventListener("pointerdown", onPointerDown);
    input.addEventListener("input", onInput);
    input.addEventListener("keydown", stop); // arrows, Home, End take over
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("pageshow", onPageShow);

    input.value = saved();
    paint(+input.value);

    return () => {
      stop();
      input.removeEventListener("pointerdown", onPointerDown);
      input.removeEventListener("input", onInput);
      input.removeEventListener("keydown", stop);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return (
    <div className="theme" ref={rootRef}>
      <span>Night</span>
      <input
        ref={inputRef}
        id="theme-shift"
        type="range"
        min="0"
        max="100"
        step="1"
        defaultValue="0"
        aria-label="Blend the palette from Night to Solarized Light"
      />
      <span>Solarized</span>
    </div>
  );
}

export default ThemeSlider;
