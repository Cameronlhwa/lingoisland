"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import { PenLine, Send, type LucideIcon } from "lucide-react";
import { FONT_DISPLAY, PrimaryButton, StepFrame } from "./ui";
import s from "./Letter.module.css";

// The hand stamp lands on the actual piece of stationery. The imprint stays
// on the page when the handle comes back up.
export const POSTMARK_MS = 840;
export const SPIN_MS = POSTMARK_MS + 720;
export const BURST_MS = POSTMARK_MS + 1560;
export const TAKEOFF_MS = POSTMARK_MS + 2930;
export const PLAN_REVEAL_MS = TAKEOFF_MS + 260;

function ConfirmationSeal({
  className,
  testId,
}: {
  className?: string;
  testId?: string;
}) {
  return (
    <svg
      className={className}
      data-testid={testId}
      viewBox="0 0 106 62"
      lang="zh-Hans"
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d="M6 2L51 2.8 99 2Q104 2 104 7L103.4 33 104 55Q104 60 98 60L69 59.2 7 60Q2 60 2 55L2.8 22 2 8Q2 2 6 2Z"
      />
      <path
        d="M7 7L99 6.5 99.4 55 6.5 55.5Z"
        fill="none"
        stroke="#fff0cb"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <text
        x="53"
        y="45"
        textAnchor="middle"
        fontSize="40"
        fontWeight="800"
        fontFamily="'Kaiti SC', 'STKaiti', 'Songti SC', 'Noto Serif CJK SC', serif"
        fill="#fff5da"
      >
        确认
      </text>
    </svg>
  );
}

function IslandPostmark({ press = false }: { press?: boolean }) {
  return (
    <>
      <ConfirmationSeal
        className={press ? s.imprint : s.printed}
        testId={press ? "letter-ink" : undefined}
      />
      {press && (
        <div className={s.stamper} data-testid="letter-stamp">
          <svg viewBox="0 0 140 164" fill="none">
            <defs>
              <linearGradient id="island-wood">
                <stop stopColor="#824121" />
                <stop offset=".15" stopColor="#cd7936" />
                <stop offset=".32" stopColor="#f5b467" />
                <stop offset=".65" stopColor="#bd602e" />
                <stop offset="1" stopColor="#6a321c" />
              </linearGradient>
              <radialGradient id="island-knob" cx=".34" cy=".24" r=".79">
                <stop stopColor="#73b6a1" />
                <stop offset=".5" stopColor="#246c56" />
                <stop offset="1" stopColor="#123f38" />
              </radialGradient>
            </defs>
            <ellipse cx="70" cy="145" rx="56" ry="14" fill="#992d1e" />
            <path
              d="M9 120v20c0 20 122 20 122 0v-20Z"
              fill="url(#island-wood)"
              stroke="#763819"
              strokeWidth="1.6"
            />
            <path
              d="M10 133c5 14 115 19 120 0M12 137c12 14 104 15 114 2"
              stroke="#733c1f"
              opacity=".42"
            />
            <ellipse
              cx="70"
              cy="120"
              rx="61"
              ry="15"
              fill="#f6be72"
              stroke="#945124"
              strokeWidth="2"
            />
            <ellipse
              cx="70"
              cy="119"
              rx="50"
              ry="10"
              stroke="#ce803e"
              strokeWidth="1.8"
            />
            <path
              d="M39 116c1-20 21-13 14-56h34c-7 43 13 36 14 56-12 9-50 9-62 0Z"
              fill="url(#island-wood)"
              stroke="#8c471f"
              strokeWidth="2"
            />
            <path
              d="M51 78q18 6 38 0M45 107q25 7 50 0"
              stroke="#7f431e"
              strokeWidth="6"
            />
            <path
              d="M51 76q18 6 38 0M45 105q25 7 50 0"
              stroke="#ffe197"
              strokeWidth="3"
            />
            <path
              d="M70 5c-49 0-47 39-17 63 8 6 26 6 34 0C117 44 119 5 70 5Z"
              stroke="#164638"
              strokeWidth="2"
              fill="url(#island-knob)"
            />
            <path
              d="M45 29Q48 16 65 15"
              stroke="#fff5c7"
              strokeWidth="5"
              opacity=".56"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </>
  );
}

type Props = {
  name: string;
  setName: (value: string) => void;
  milestone: string;
  summary: { icon: LucideIcon; label: string }[];
  completed: boolean;
  sealed: boolean;
  commit: (origin: DOMRect) => void;
};

export function Letter({
  name,
  setName,
  milestone,
  summary,
  completed,
  sealed,
  commit,
}: Props) {
  const card = useRef<HTMLDivElement>(null);
  const signed = name.trim().slice(0, 40);
  return (
    <StepFrame title={completed ? "Ready to continue your Mandarin journey?" : "Ready to begin your Mandarin journey?"} compact>
      {completed && (
        <p className={s.note} data-testid="commitment-lesson-note">
          Nice work on your first lesson. Seal your plan to keep going.
        </p>
      )}
      <div ref={card} data-testid="commitment-card" className={s.card}>
        <div className={s.postage} aria-hidden="true">
          <span />
          {sealed && <IslandPostmark press />}
        </div>
        <p className={s.kicker}>Your first milestone</p>
        <p
          className={s.milestone}
          style={{ fontFamily: FONT_DISPLAY }}
          data-testid="commitment-milestone"
        >
          {milestone}
        </p>
        <ul aria-label="Your plan">
          {summary.map(({ icon: Icon, label }, i) => (
            <li key={i}>
              <Icon size={16} aria-hidden />
              {label}
            </li>
          ))}
        </ul>
        <p className={s.promise} data-testid="commitment-statement">
          {signed
            ? `I, ${signed}, am ready to begin my Mandarin journey.`
            : "I am ready to begin my Mandarin journey."}
        </p>
        <label htmlFor="commitment-name">
          Your first name <span>(optional)</span>
        </label>
        <div className={s.signature}>
          <PenLine size={17} aria-hidden />
          <input
            id="commitment-name"
            value={name}
            disabled={sealed}
            maxLength={40}
            autoComplete="given-name"
            placeholder="Sign here"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      </div>
      <PrimaryButton
        className="mt-5"
        disabled={sealed}
        data-testid="commitment-cta"
        onClick={() => {
          if (card.current) commit(card.current.getBoundingClientRect());
        }}
      >
        {sealed ? (
          "Opening your plan…"
        ) : (
          <>
            I’m ready, start my plan <Send size={17} aria-hidden />
          </>
        )}
      </PrimaryButton>
    </StepFrame>
  );
}

// This layer spans both screens. Use the signed name only for the local reveal.
export function LetterFlight({
  origin,
  name,
  onFinish,
}: {
  origin: DOMRect;
  name: string | null;
  onFinish: () => void;
}) {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fallback = window.setTimeout(
      onFinish,
      media.matches ? 160 : PLAN_REVEAL_MS + 760,
    );
    media.addEventListener("change", onFinish);
    return () => {
      window.clearTimeout(fallback);
      media.removeEventListener("change", onFinish);
    };
  }, [onFinish]);
  const style = {
    "--postmark": POSTMARK_MS + "ms",
    "--spin": SPIN_MS + "ms",
    "--burst": BURST_MS + "ms",
    "--takeoff": TAKEOFF_MS + "ms",
    "--reveal": PLAN_REVEAL_MS + "ms",
    "--left": origin.x + "px",
    "--top": origin.y + "px",
    "--w": origin.width + "px",
    "--h": origin.height + "px",
    "--scale": Math.min(0.54, 185 / origin.width, 130 / origin.height),
  } as CSSProperties;
  return (
    <div
      className={s.flight}
      aria-hidden="true"
      data-testid="island-send"
      style={style}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) onFinish();
      }}
    >
      <div className={s.horizon} />
      <div className={s.back} />
      <div className={s.sheet}>
        <div className={s.postage}>
          <span />
          <IslandPostmark />
        </div>
      </div>
      <div className={s.orbit} />
      <div className={s.halo} />
      <div className={s.mail} data-testid="sealed-envelope">
        <div className={s.reverse}>
          <div className={s.postage}>
            <span />
            <IslandPostmark />
          </div>
        </div>
        <div className={s.face}>
          <div className={s.pocket} />
          <div className={s.flap} />
          <div className={s.wax}>
            <ConfirmationSeal />
          </div>
          <div className={s.burst}>
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} style={{ rotate: i * 36 + "deg" }} />
            ))}
          </div>
        </div>
      </div>
      <div className={s.stars}>
        {Array.from({ length: 24 }, (_, i) => (
          <i
            key={i}
            style={{
              rotate: i * 15 + 8 + "deg",
              "--travel": 58 + ((i * 13) % 43) + "%",
              "--lag": (i * 37) % 105 + "ms",
            } as CSSProperties}
          />
        ))}
      </div>
      {name && (
        <div
          className={s.recipient}
          style={{ fontFamily: FONT_DISPLAY }}
          data-testid="letter-recipient"
        >
          For <bdi>{name}</bdi>
        </div>
      )}
      <svg className={s.foam} viewBox="0 0 500 70" preserveAspectRatio="none">
        <path
          fill="#e1f7f5"
          opacity=".65"
          d="M0 30Q120 66 235 25T500 29V70H0Z"
        />
        <path fill="#fff" d="M0 40Q130 10 260 41T500 31V70H0Z" />
      </svg>
    </div>
  );
}

// Latch the entry on mount so removing the letter doesn't interrupt the graph.
// Returning directly to a saved offer should always show the finished graph.
export function PlanArrival({
  fromLetter,
  children,
}: {
  fromLetter: boolean;
  children: ReactNode;
}) {
  const [entering] = useState(fromLetter);
  return entering ? (
    <div className={s.arrival}>{children}</div>
  ) : (
    <>{children}</>
  );
}
