"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import type { StepId } from "@/lib/onboarding/personalized/flow";
import { Fishing } from "./Fishing";
import s from "./IslandMotion.module.css";

import { JourneyPainting, type Painting } from "./JourneyPainting";
import type { GoalKey } from "@/lib/onboarding/personalized/goals";

const Topic = createContext<GoalKey>("other");
const Motion = createContext(false);
const Step = createContext<StepId>("goal");
const postcards: Partial<Record<StepId, string>> = {
  using_pain: "boat",
  reviews: "island",
};
export const useIslandMotion = () => useContext(Motion);

export function IslandJourney({
  active,
  variant,
  goal,
  step,
  children,
}: {
  active: boolean;
  variant?: "test" | "control";
  goal?: GoalKey | null;
  step: StepId;
  children: ReactNode;
}) {
  return (
    <Motion.Provider value={active}>
      <Topic.Provider value={goal ?? "other"}>
        <Step.Provider value={step}>
          <div
            data-graphics={variant}
            className={active ? s.journey : undefined}
          >
            {children}
          </div>
        </Step.Provider>
      </Topic.Provider>
    </Motion.Provider>
  );
}

export function Voyage({ index, total }: { index: number; total: number }) {
  const postcard = postcards[useContext(Step)];
  if (!useIslandMotion()) return null;
  return (
    <span aria-hidden="true" className={s.route} data-testid="island-route">
      {[0.25, 0.5, 0.75, 1].map((n) => (
        <i
          key={n}
          style={{ left: n * 100 + "%" }}
          data-earned={index / total >= n}
        />
      ))}
      <span
        style={{ left: Math.min(96, (index / total) * 100) + "%" }}
        className={postcard ? s.hop : s.marker}
      />
      {postcard && (
        <span
          className={s.postcard}
          data-postcard={postcard}
          style={{
            left: Math.min(88, Math.max(12, (index / total) * 100)) + "%",
          }}
        >
          <span className={s.art} />
          <span className={s.gleam}>✦</span>
        </span>
      )}
    </span>
  );
}
export function Catch({ done }: { done: boolean }) {
  if (!useIslandMotion()) return null;
  return (
    <div className={s.catch} data-testid="island-catch">
      <Fishing />
      {done && <Prize inline />}
    </div>
  );
}
export function Prize({
  inline = false,
  finish = false,
}: {
  inline?: boolean;
  finish?: boolean;
}) {
  const topic = useContext(Topic);
  const rewardScene: Painting = finish
    ? "lanterns"
    : topic === "everyday"
      ? "tea"
      : topic === "school"
        ? "stars"
        : topic === "travel"
          ? "rainbow"
          : "bloom";
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (inline) return;
    const animation = requestAnimationFrame(() => {
      const host = ref.current?.parentElement;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 94 || rect.top < 0)
        host.scrollIntoView({ block: "center", behavior: "instant" });
    });
    return () => cancelAnimationFrame(animation);
  }, [inline]);
  if (!inline)
    return (
      <span
        ref={ref}
        className={finish ? s.finale : s.catchOfDay}
        data-testid="island-prize"
        aria-hidden="true"
      >
        <span className={s.seascape} data-testid="watercolor-reward">
          <JourneyPainting name={rewardScene} duration={finish ? 2100 : 1150} />
        </span>
        {rewardScene !== "bloom" && rewardScene !== "tea" && (
          <svg className={s.swoop} viewBox="0 0 52 44">
            <path
              pathLength="1"
              d="M6 24Q11 27 18 36Q25 24 46 7"
              stroke="#fff8da"
              strokeWidth="11"
              fill="none"
              strokeLinecap="round"
            />
            <path
              pathLength="1"
              d="M6 24Q11 27 18 36Q25 24 46 7"
              stroke="#177353"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        )}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <i
            key={i}
            style={{
              left: 10 + i * 13 + "%",
              animationDelay: (i % 3) * 0.09 + "s",
            }}
          >
            ✦
          </i>
        ))}
      </span>
    );

  const reward = (
    <span className={s.prize} aria-hidden="true" data-testid="island-prize">
      <span className={s.souvenir} data-testid="watercolor-reward">
        <span className={s.horizon} />
        <svg viewBox="0 0 120 78" className={s.ribbon}>
          <path
            d="M9 64Q29 69 47 65T80 65T113 64"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            className={s.check}
            pathLength="1"
            d="M78 34l9 8 18-21"
            fill="none"
            stroke="#22765e"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <i key={i} style={{ transform: "rotate(" + i * 45 + "deg)" }}>
          <b />
        </i>
      ))}
    </span>
  );
  return reward;
}
// Preserve the control image's dimensions and its decorative or descriptive role.
export function PaintedGuide({
  children,
  alt,
  className,
}: {
  children: ReactNode;
  alt: string;
  className?: string;
}) {
  if (!useIslandMotion()) return <>{children}</>;
  return (
    <svg
      data-testid="painted-guide"
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt}
      viewBox="1190 713 346 310"
      width="88"
      height="88"
      className={className}
    >
      <image
        href="/onboarding/journey-island-v2.webp"
        width="1536"
        height="1024"
      />
    </svg>
  );
}

// Instant transitions have no stable feedback slot. Animate the edges of
// the active section, keeping the center available for words and controls.
export function Ripple() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host =
      document.querySelector('[data-testid="first-lesson"]') ??
      document.querySelector('[data-step="first_lesson"]');
    const items = host?.querySelectorAll<HTMLElement>(
      '.lesson-message,[data-testid="lesson-match"],[data-testid="writing-task"],[data-testid="course-placement"],[role="progressbar"]',
    );
    const target = items?.[items.length - 1];
    if (!target) return;
    const effect = target.animate(
      [
        { boxShadow: "0 0 0 0 #edb34700" },
        { boxShadow: "0 0 0 4px #edb347aa,0 0 0 8px #59b99e55", offset: 0.25 },
        { boxShadow: "0 0 0 10px #59b99e00" },
      ],
      { duration: 930, easing: "ease-out" },
    );
    return () => effect.cancel();
  }, []);
  return null;
}
