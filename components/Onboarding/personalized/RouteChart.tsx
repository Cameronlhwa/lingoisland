"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import type { Roadmap } from "@/lib/onboarding/personalized/roadmap";
import type { Progress } from "@/lib/onboarding/personalized/progress";
import { usePassage } from "./Passage";
import s from "./Passage.module.css";

export function RouteChart({
  roadmap,
  progress,
  showNumbers,
  children,
}: {
  roadmap: Roadmap;
  progress: Progress;
  showNumbers: boolean;
  children: ReactNode;
}) {
  const id = useId().replace(/:/g, "");
  const cue = usePassage();
  const destination = progress.moment.replace(/^Week [0-9]+:\s*/, "");
  const stages = roadmap.stages.map((item, j) =>
    j === 3 && destination
      ? {
          ...item,
          title: destination.charAt(0).toUpperCase() + destination.slice(1),
        }
      : item,
  );
  const sound = useRef(cue);
  sound.current = cue;
  const [play, setPlay] = useState(0);
  const [stage, setStage] = useState(0);
  const line = useRef<SVGPathElement>(null);
  const clip = useRef<SVGRectElement>(null);
  const cursor = useRef<SVGGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const left = showNumbers ? 43 : 24;
  const points = roadmap.stages.map(({ week }, j) => ({
    x: left + (j ? week / roadmap.finalWeek : 0) * (302 - left),
    y: [145, 117, 76, 30][j],
  }));
  const curve = points.reduce((d, { x, y }, j) => {
    if (!j) return "M" + x + " " + y;
    const prev = points[j - 1],
      dx = (x - prev.x) * 0.36;
    return (
      d +
      " C" +
      (prev.x + dx) +
      " " +
      prev.y +
      " " +
      (x - dx) +
      " " +
      (y + 9) +
      " " +
      x +
      " " +
      y
    );
  }, "");
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const path = line.current!;
    const total = path.getTotalLength();
    let frame = 0,
      start = 0,
      current = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      clip.current?.setAttribute("width", "332");
      cursor.current?.setAttribute("visibility", "hidden");
      setStage(3);
    };
    const draw = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / 2350);
      const pt = path.getPointAtLength(total * (t * t * (3 - 2 * t)));
      clip.current?.setAttribute("width", String(pt.x + 1));
      cursor.current?.setAttribute(
        "transform",
        "translate(" + pt.x + " " + pt.y + ")",
      );
      cursor.current?.setAttribute("visibility", "visible");
      const hit = points.reduce(
        (n, point, j) => (point.x <= pt.x + 1 ? j : n),
        0,
      );
      if (hit > current) {
        current = hit;
        setStage(hit);
        sound.current?.(hit === 3 ? "fairyDust" : "tap");
      }
      if (t < 1) frame = requestAnimationFrame(draw);
      else finish();
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((item) => item.isIntersecting)) return;
        observer.disconnect();
        if (!media.matches) frame = requestAnimationFrame(draw);
      },
      { threshold: 0.25 },
    );
    if (media.matches) finish();
    else {
      setStage(0);
      clip.current?.setAttribute("width", "0");
      observer.observe(wrap.current!);
    }
    media.addEventListener("change", finish);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", finish);
    };
  }, [play, curve]);
  return (
    <div className={s.chartLayout} data-testid="route-chart" data-stage={stage}>
      <div ref={wrap} className={s.chart}>
        <div className={s.chartHead}>
          <strong>Estimated vocabulary growth</strong>
          <button
            type="button"
            className={s.replay}
            aria-label="Replay progress"
            onClick={() => setPlay((n) => n + 1)}
          >
            <RotateCcw size={16} /> Replay
          </button>
        </div>
        <svg
          viewBox="0 0 332 181"
          role="img"
          data-testid="progress-chart"
          aria-label={
            showNumbers
              ? "Estimated growth from " +
                progress.ticks[0] +
                " to " +
                progress.ticks[3] +
                " words by week " +
                roadmap.finalWeek
              : "Illustrative vocabulary growth over " +
                roadmap.finalWeek +
                " weeks"
          }
        >
          <defs>
            <linearGradient id={id + "fill"} x2="0" y2="1">
              <stop stopColor="#3eb69e" stopOpacity=".58" />
              <stop offset="1" stopColor="#93e2cb" stopOpacity=".13" />
            </linearGradient>
            <clipPath id={id + "reveal"}>
              <rect ref={clip} width="0" height="156" />
            </clipPath>
          </defs>
          {points.map(({ y }, j) => (
            <g key={j}>
              <line
                x1={left}
                x2={312}
                y1={y}
                y2={y}
                stroke="#c4dbd2"
                strokeDasharray={j ? "3 4" : undefined}
              />
              {showNumbers && (
                <text
                  data-testid="progress-tick"
                  x="34"
                  y={y + 4}
                  textAnchor="end"
                  fill="#425e60"
                  fontSize="11"
                >
                  {progress.ticks[j]}
                </text>
              )}
            </g>
          ))}
          <path d={curve} stroke="#b0cebf" strokeDasharray="3 5" fill="none" />
          <g clipPath={"url(#" + id + "reveal)"}>
            <path
              data-testid="progress-area"
              d={curve + " V145 H" + left + " Z"}
              fill={"url(#" + id + "fill)"}
            />
            <path
              ref={line}
              d={curve}
              stroke="#14745d"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
          {points.map(({ x, y }, j) => (
            <g key={j}>
              <circle
                cx={x}
                cy={y}
                r={j === stage ? 9 : 5}
                fill={j <= stage ? "#146c54" : "#e1ebe5"}
                stroke="white"
                strokeWidth="2"
              />
              {j === 3 && stage === 3 && (
                <path
                  d="M297 30l4 4 6-8"
                  fill="none"
                  stroke="white"
                  strokeWidth="2.2"
                />
              )}
              <text
                x={x}
                y="172"
                fill={j <= stage ? "#146451" : "#52686a"}
                fontWeight="700"
                fontSize="12"
                textAnchor="middle"
              >
                {j ? "Wk " + roadmap.stages[j].week : "Today"}
              </text>
            </g>
          ))}
          <g ref={cursor} visibility="hidden">
            <circle r="13" fill="#ffbc51" opacity=".35" />
            <circle r="6.5" fill="#ee9132" stroke="#fff" strokeWidth="2" />
          </g>
        </svg>
        <div className={s.current} aria-hidden="true">
          <div key={stage}>
            <strong>{stages[stage].when}</strong>
            {stages[stage].title}
          </div>
        </div>
        {children}
      </div>
      <ol aria-label="Your planned learning milestones" className={s.stages}>
        {stages.map((item, j) => (
          <li
            key={item.week}
            data-reached={j <= stage}
            data-current={j === stage}
          >
            <b aria-hidden>{j + 1}</b>
            <div>
              <strong>{item.when}</strong>
              <p>{item.title}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
