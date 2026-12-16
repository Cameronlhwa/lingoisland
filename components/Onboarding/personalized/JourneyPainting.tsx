"use client";
import { useEffect, useRef, useState } from "react";
import { Scene } from "./WatercolorScene";

// Only these studies have a text-free alternative suitable for live lessons.
export const paintings = {
  flight: 0,
  tide: 1,
  train: 2,
  tea: 3,
  clearing: 4,
  greeting: 6,
  market: 7,
  lanterns: 8,
  kite: 10,
  lighthouse: 11,
  bloom: 12,
  stars: 13,
  fish: 14,
  rainbow: 15,
  bamboo: 16,
  route: 18,
} as const;
export type Painting = keyof typeof paintings;

export function JourneyPainting({
  name,
  duration = 1780,
}: {
  name: Painting;
  duration?: number;
}) {
  const [frame, setFrame] = useState(0.94);
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let request = 0;
    let start: number | undefined;
    let last = -100;
    const draw = (now: number) => {
      start ??= now;
      const time = Math.min(1, (now - start) / duration);
      if (now - last >= 32 || time === 1) {
        last = now;
        setFrame(time);
      }
      if (time < 1) request = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(request);
      setFrame(0.94);
    };
    const visible = new IntersectionObserver((entries) => {
      if (!entries[entries.length - 1].isIntersecting || media.matches) return;
      visible.disconnect();
      request = requestAnimationFrame(draw);
    });
    if (host.current && !media.matches) {
      setFrame(0);
      visible.observe(host.current);
    }
    media.addEventListener("change", stop);
    return () => {
      visible.disconnect();
      cancelAnimationFrame(request);
      media.removeEventListener("change", stop);
    };
  }, [name, duration]);
  return (
    <span
      ref={host}
      aria-hidden="true"
      data-island-scene={name}
      style={{ display: "block", pointerEvents: "none" }}
    >
      <Scene decorative i={paintings[name]} t={frame} />
    </span>
  );
}
