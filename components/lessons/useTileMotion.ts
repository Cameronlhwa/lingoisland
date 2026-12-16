"use client";
import { useLayoutEffect, useRef } from "react";
import { usePassage } from "@/components/lessons/lessonEffects";

// Capture the starting geometry before the existing answer handler updates
// state. Only animate DOM nodes that survive a genuine placement or undo.
export function useTileMotion<T extends HTMLElement>() {
  const root = useRef<T>(null);
  const cue = usePassage();
  const pending = useRef<{
    from: DOMRect;
    target: string;
    match: boolean;
  } | null>(null);
  function move(
    source: string,
    target: string,
    kind: "place" | "undo" | "match" | "last" = "place",
  ) {
    if (!cue || !root.current) return;
    const tile = root.current.querySelector<HTMLElement>(
      '[data-testid="' + CSS.escape(source) + '"]',
    );
    if (!tile) return;
    const match = kind === "match" || kind === "last";
    cue(
      match
        ? kind === "last"
          ? "win"
          : "match"
        : kind === "undo"
          ? "turn"
          : "drop",
    );
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pending.current = { from: tile.getBoundingClientRect(), target, match };
    }
  }
  useLayoutEffect(() => {
    const task = pending.current;
    pending.current = null;
    if (!task || !root.current) return;
    const target = root.current.querySelector<HTMLElement>(
      '[data-testid="' + CSS.escape(task.target) + '"]',
    );
    if (!target?.animate) return;
    const dest = target.getBoundingClientRect();
    const x = task.from.left + task.from.width / 2 - dest.left - dest.width / 2;
    const y = task.from.top + task.from.height / 2 - dest.top - dest.height / 2;
    const lift = task.match ? 0 : 1;
    target.animate(
      [
        {
          transform:
            "translate(" + x * lift + "px," + y * lift + "px) scale(.91)",
          opacity: task.match ? 1 : 0.4,
        },
        {
          offset: 0.66,
          transform: "translate(0,-3px) scale(1.055)",
          opacity: 1,
          boxShadow: task.match
            ? "0 0 0 6px #ffbf5766"
            : "0 5px 14px #17664c33",
        },
        { transform: "none", opacity: 1 },
      ],
      {
        duration: task.match ? 360 : 255,
        easing: "cubic-bezier(.22,.68,.24,1)",
      },
    );
  });
  return { root, move, cue };
}
