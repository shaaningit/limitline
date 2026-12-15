"use client";

import { useEffect } from "react";

// Touch feel for the whole app (founder, Dec 15: "the most banger UI, even the tap gestures").
// One listener on the document, so every page gets it with no per-component wiring:
//   * press: anything tappable sinks a little while your finger is down (CSS: .is-pressed) and
//     springs back past its size when you let go (.is-released). How far it sinks is --press.
//   * burst: a volt ring opens where your finger landed.
//   * haptics: a light tick on buttons, tabs and cards. Android vibrates; on iPhone (iOS 18+)
//     clicking a hidden system switch gives the same tick. Elsewhere nothing happens.
// All of it is off when the phone asks for reduced motion.

const TAPPABLE = 'a[href], button, [role="button"], [role="tab"], summary, label, select, .tilt';
const HAPTIC = 'button, .button, .bottom-nav a, .quest-tabs a, .tilt, [role="tab"], [data-haptic]';
const MIN_PRESS_MS = 110; // a quick tap still shows the squeeze before it springs back

let iosSwitch: HTMLLabelElement | null = null;

// A short tick. "success" is a double tick for good news (a quest checked, a request sent).
export function haptic(kind: "tap" | "success" = "tap") {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(kind === "success" ? [10, 60, 18] : 8);
    } catch {
      // Some browsers refuse before the first tap; a missing tick is fine.
    }
    return;
  }
  // iOS Safari has no vibrate(), but toggling a native switch plays the system haptic.
  if (!iosSwitch) {
    iosSwitch = document.createElement("label");
    iosSwitch.ariaHidden = "true";
    iosSwitch.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    iosSwitch.appendChild(input);
    document.body.appendChild(iosSwitch);
  }
  iosSwitch.click();
  if (kind === "success") setTimeout(() => iosSwitch?.click(), 90);
}

export function Tap() {
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let pressed: { el: HTMLElement; at: number } | null = null;

    const burst = (x: number, y: number, strong: boolean) => {
      const b = document.createElement("span");
      b.className = strong ? "tap-burst strong" : "tap-burst";
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
      b.addEventListener("animationend", () => b.remove(), { once: true });
      document.body.appendChild(b);
    };

    const release = () => {
      if (!pressed) return;
      const { el, at } = pressed;
      pressed = null;
      const wait = Math.max(0, MIN_PRESS_MS - (performance.now() - at));
      setTimeout(() => {
        el.classList.remove("is-pressed");
        el.classList.add("is-released");
        el.addEventListener("animationend", () => el.classList.remove("is-released"), { once: true });
      }, wait);
    };

    const down = (e: PointerEvent) => {
      if (motion.matches || e.button > 0) return;
      const el = (e.target as Element | null)?.closest<HTMLElement>(TAPPABLE);
      if (!el || el.matches(":disabled, [aria-disabled='true']") || el.closest("[data-no-press]")) return;
      release();
      el.classList.remove("is-released");
      el.classList.add("is-pressed");
      pressed = { el, at: performance.now() };
      burst(e.clientX, e.clientY, el.matches(".button-primary"));
      // Android: tick on press for an instant feel (once the page has had a first tap).
      if (e.pointerType !== "mouse" && el.matches(HAPTIC) && "vibrate" in navigator && navigator.userActivation?.hasBeenActive) {
        haptic();
      }
    };

    // iPhone: the switch trick needs a real click, so tick there instead.
    const click = (e: MouseEvent) => {
      if (motion.matches || "vibrate" in navigator) return;
      const el = (e.target as Element | null)?.closest(HAPTIC);
      if (el && !el.matches(":disabled") && e.detail > 0) haptic();
    };

    // Moving more than a little means a scroll, not a tap: let go without the spring.
    const move = (e: PointerEvent) => {
      if (!pressed || e.pointerType === "mouse") return;
      const r = pressed.el.getBoundingClientRect();
      const out = e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12;
      if (out) {
        pressed.el.classList.remove("is-pressed");
        pressed = null;
      }
    };

    document.addEventListener("pointerdown", down, { passive: true, capture: true });
    document.addEventListener("pointerup", release, { passive: true, capture: true });
    document.addEventListener("pointercancel", release, { passive: true, capture: true });
    document.addEventListener("pointermove", move, { passive: true, capture: true });
    document.addEventListener("click", click, { capture: true });
    addEventListener("blur", release);
    return () => {
      document.removeEventListener("pointerdown", down, { capture: true });
      document.removeEventListener("pointerup", release, { capture: true });
      document.removeEventListener("pointercancel", release, { capture: true });
      document.removeEventListener("pointermove", move, { capture: true });
      document.removeEventListener("click", click, { capture: true });
      removeEventListener("blur", release);
    };
  }, []);
  return null;
}
