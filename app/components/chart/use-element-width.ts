"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The rendered width of an element, kept current with a ResizeObserver, so an SVG chart can draw at its
 * real pixel size (crisp text, bars capped in pixels). 0 until the first measurement.
 */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    // The observer reports the first size as soon as it starts observing.
    const observer = new ResizeObserver((entries) => {
      const next = Math.floor(entries[0]?.contentRect.width ?? 0);
      setWidth((current) => (current === next ? current : next));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}
