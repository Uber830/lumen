import { useLayoutEffect, useState } from "react";

/** The height the panel takes: the space left on the screen. It measures the space instead
 *  of subtracting a fixed rem, which broke when the header of a role wrapped. */
export function usePanelHeight(ref: React.RefObject<HTMLElement | null>): number | null {
  const [height, setHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const main = element.closest("main");
      // The margin of the foot of the page: the panel ends where the
      // page ends, not at the edge of the window.
      const foot = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
      // The card that holds the panel draws a line under itself, and
      // that line is part of the height of the page.
      const card = element.closest("section");
      const edge = card ? parseFloat(getComputedStyle(card).borderBottomWidth) || 0 : 0;
      const available = window.innerHeight - element.getBoundingClientRect().top - foot - edge;
      // The height is cut down, never up: a panel one pixel taller
      // than the space it has would put a scrollbar on the page.
      setHeight(Math.max(520, Math.floor(available)));
    };

    measure();
    window.addEventListener("resize", measure);
    // The letters of the system arrive after the first paint: the
    // header can change its height with them.
    void document.fonts?.ready.then(measure);

    return () => {
      window.removeEventListener("resize", measure);
    };
  }, [ref]);

  return height;
}
