import { useLayoutEffect, useRef, type RefObject } from "react";

/** Out of the way first, then the rest close up. */
const LEAVE_MS = 150;
const MOVE_MS = 240;
const WAIT_MS = 50;
const EASE = "cubic-bezier(0.2, 0, 0, 1)";

/** To tell ours from anything else that moves. */
const MOTION = "list";

type Place = { x: number; y: number; width: number; height: number; el: HTMLElement };

const placesIn = (list: HTMLElement) =>
  new Map([...list.querySelectorAll<HTMLElement>("[data-item]")].map((el): [string, Place] => [el.dataset.item!, { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, el }]));

/** Headings only fade. */
const smallOf = (el: HTMLElement) => (el.tagName === "BUTTON" ? "scale(0.94)" : "none");

/** Where it's drawn right now, when it was still on its way. */
function movedBy(el: HTMLElement): { x: number; y: number } {
  const { transform } = getComputedStyle(el);
  if (transform === "none") return { x: 0, y: 0 };
  const { m41, m42 } = new DOMMatrix(transform);
  return { x: m41, y: m42 };
}

/** What was taken out fades where it was. React has already let go of it, so it's a copy. */
function fadeOut(list: HTMLElement, { el, x, y, width, height }: Place) {
  const copy = el.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-item");
  copy.inert = true;
  Object.assign(copy.style, { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, margin: "0", pointerEvents: "none", transform: "none" });
  // Under the ones that take its place.
  list.prepend(copy);
  const leaving = copy.animate({ opacity: [getComputedStyle(copy).opacity, "0"], transform: ["none", smallOf(el)] }, { duration: LEAVE_MS, easing: "ease-out", fill: "forwards" });
  leaving.onfinish = leaving.oncancel = () => copy.remove();
}

/**
 * Fades out what's taken off a list, fades in what's put on it, and moves the rest to where they go. Each of them has its key
 * in `data-item`, and the list is what they're placed in. Nothing moves when `list` changes, since that's another list.
 */
export function useListMotion(ref: RefObject<HTMLElement | null>, keys: string[], list: string) {
  const last = useRef<{ list: string; places: Map<string, Place> } | null>(null);
  const order = keys.join("\n");

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => {
      const places = placesIn(box);
      last.current = { list, places };
      return places;
    };
    const before = last.current;
    const now = measure();
    // Its size changes how wide everything in it is.
    const sized = new ResizeObserver(measure);
    sized.observe(box);
    const stop = () => sized.disconnect();
    if (!before || before.list !== list || !before.places.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return stop;

    const [top, bottom] = [box.scrollTop - box.clientHeight / 2, box.scrollTop + box.clientHeight * 1.5];
    const isNear = (y: number) => y > top && y < bottom;
    const gone = [...before.places].filter(([key]) => !now.has(key)).map(([, place]) => place);
    const added = [...now].filter(([key]) => !before.places.has(key)).map(([, place]) => place);
    // A new name can be a new key. It's still the same one if it's in the same place.
    const isRenamed = (place: Place) => [gone, added].every((places) => places.length === 1 && places[0].x === place.x && places[0].y === place.y);
    for (const place of gone) if (isNear(place.y) && !isRenamed(place)) fadeOut(box, place);
    for (const [key, place] of now) {
      const { el, x, y } = place;
      const was = before.places.get(key);
      const appear = (wait = WAIT_MS) => el.animate({ opacity: ["0", getComputedStyle(el).opacity], transform: [smallOf(el), "none"] }, { id: MOTION, duration: LEAVE_MS, delay: wait, easing: EASE, fill: "backwards" });
      if (!was) {
        if (isNear(y) && !isRenamed(place)) appear();
        continue;
      }
      const off = movedBy(el);
      const [dx, dy] = [was.x + off.x - x, was.y + off.y - y];
      if ((!dx && !dy) || !(isNear(y) || isNear(was.y))) continue;
      for (const running of el.getAnimations()) if (running.id === MOTION) running.cancel();
      // Going around to the next row, it would fly over all the others. It waits for the one in its place to be out of there.
      if (was.x !== x && was.y !== y) {
        fadeOut(box, { ...was, el });
        appear(LEAVE_MS);
      } else el.animate({ transform: [`translate(${dx}px, ${dy}px)`, "none"] }, { id: MOTION, duration: MOVE_MS, delay: WAIT_MS, easing: EASE, fill: "backwards" });
    }
    return stop;
  }, [ref, order, list]);
}
