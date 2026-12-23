import { useLayoutEffect, useRef } from "react";

const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
const ease = "cubic-bezier(.16,1,.3,1)";

// Keep wheel, trackpad and touch scrolling native. Animate a nearby destination
// only, so a jump across hundreds of loans does not fly through every row.
export function revealInView(node: HTMLElement | null, initial = false) {
  if (!node || !node.isConnected) return;
  const rect = node.getBoundingClientRect();
  const nearby = Math.abs(rect.top) < window.innerHeight * 1.6;
  node.scrollIntoView({
    block: "start",
    inline: "nearest",
    behavior: initial || preference.matches || !nearby ? "instant" : "smooth",
  });
}

export function useWorkspaceMotion(screen: string, identity?: number | string) {
  useLayoutEffect(() => {
    const section = document.querySelector("main > section");
    if (!section || preference.matches || !Element.prototype.animate) return;
    let stopped = false;
    const animations = new Set<Animation>();
    function enter(el: Element, delay: number, offset: number) {
      const a = el.animate(
        [
          { opacity: 0, translate: "0 " + offset + "px", scale: "1" },
          { opacity: 1, translate: "0 0", scale: "1" },
        ],
        { duration: 410, delay, easing: ease, fill: "backwards" },
      );
      animations.add(a);
      a.onfinish = a.oncancel = () => animations.delete(a);
    }
    // Animate headings separately. Never split accessible text or re-animate on
    // polling, typing, sorting or focus changes.
    const heading = section.querySelector("h1");
    if (heading && !heading.closest(".conversation,.revealTitle"))
      enter(heading, 0, 5);
    const groups = section.querySelectorAll(
      ".figures > button, .reportGrid > article, .overview > .cb-well, :scope > .stack > article, :scope > .stack > .split > article, :scope > .split > article, .desk > article, .visits > article, .auditStats, .investigate > article, .routehead",
    );
    const observer = new IntersectionObserver(
      (entries) => {
        if (stopped) return;
        let order = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.removeAttribute("data-awaiting-entry");
          observer.unobserve(entry.target);
          // Animate only a small number of new surfaces per frame.
          if (order < 5 && !entry.target.contains(document.activeElement))
            enter(entry.target, order++ * 34, 10);
        }
      },
      { rootMargin: "0px 0px 24px" },
    );
    // Read all bounds before applying entry styles. Waiting for the observer
    // on the first screen would flash the final state before the first frame.
    const measured = Array.from(groups)
      .slice(0, 24)
      .map((el) => ({ el, rect: el.getBoundingClientRect() }));
    let visible = 0;
    for (const { el, rect } of measured) {
      // Scaling a long list changes the apparent scroll position of later rows.
      if (el.matches(".flush") || rect.height > innerHeight * 1.25) continue;
      if (rect.top > innerHeight || rect.bottom < 0) {
        el.setAttribute("data-awaiting-entry", "");
        observer.observe(el);
        continue;
      }
      if (visible < 9 && !el.contains(document.activeElement))
        enter(el, 24 + Math.min(visible++, 4) * 34, 10);
    }
    function stop() {
      stopped = true;
      observer.disconnect();
      for (const { el } of measured) el.removeAttribute("data-awaiting-entry");
      for (const animation of animations) animation.cancel();
      animations.clear();
    }
    preference.addEventListener("change", stop);
    return () => {
      preference.removeEventListener("change", stop);
      stop();
    };
  }, [screen, identity]);
}

// Only explicit dismissal takes an exit transition. Approvals, navigation,
// sign-out and access changes always replace their content immediately.
export function dismissPanel(panel: HTMLElement | null, finish: () => void) {
  if (!panel || preference.matches || !panel.animate) {
    finish();
    return;
  }
  if (panel.dataset.leaving) return;
  panel.dataset.leaving = "true";
  panel.inert = true;
  const sheet = panel.tagName === "DIALOG";
  const a = panel.animate(
    [
      { opacity: 1, translate: "0 0", scale: "1" },
      { opacity: 0, translate: sheet ? "0 16px" : "18px 0" },
    ],
    { duration: 125, easing: "ease-in", fill: "forwards" },
  );
  a.onfinish = a.oncancel = () => {
    a.oncancel = a.onfinish = null;
    delete panel.dataset.leaving;
    panel.inert = false;
    if (panel.isConnected) finish();
    a.cancel();
  };
}

// Measure only on an explicit layout change. The layout itself updates once,
// then the element glides from its previous position without reflow per frame.
export function usePositionChange(
  selector: string,
  step: boolean,
  axis: "x" | "y",
) {
  const origin = useRef<number | undefined>(undefined);
  const position = (node: HTMLElement) =>
    node.getBoundingClientRect()[axis] +
    (axis === "x" ? parseFloat(getComputedStyle(node).paddingLeft) : 0);

  useLayoutEffect(() => {
    const before = origin.current;
    origin.current = undefined;
    const target = document.querySelector<HTMLElement>(selector);
    if (
      before === undefined ||
      !target ||
      preference.matches ||
      !target.animate
    )
      return;
    const delta = before - position(target);
    if (Math.abs(delta) < 2 || Math.abs(delta) > 320) return;
    const animation = target.animate(
      [
        { translate: axis === "x" ? delta + "px 0" : "0 " + delta + "px" },
        { translate: "0 0" },
      ],
      { duration: 245, easing: ease },
    );

    const stop = () => animation.cancel();
    preference.addEventListener("change", stop);
    return () => {
      preference.removeEventListener("change", stop);
      stop();
    };
  }, [selector, step, axis]);
  return () => {
    if (preference.matches) return;
    const target = document.querySelector<HTMLElement>(selector);
    if (target) origin.current = position(target);
  };
}

export function clickedBackdrop(e: React.MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const r = e.currentTarget.getBoundingClientRect();
  return (
    e.clientX < r.left ||
    e.clientY < r.top ||
    e.clientX > r.right ||
    e.clientY > r.bottom
  );
}
