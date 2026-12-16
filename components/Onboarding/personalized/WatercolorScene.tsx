"use client";
import { useId, useState, useEffect } from "react";
// Center of the dialogue and horizontal offset of the tail, in the 480 × 300 painting.
const portraits = {
  garden: ["hibiscus", 132, 62, 9],
  temple: ["temple-walk", 146, 84, -4],
  friend: ["chat", 153, 54, 23],
  reply: ["chat", 325, 56, -28],
  stall: ["dumplings", 90, 78, 40],
} as const;
export const ideas = [
  [
    "First flight",
    "Letter → plan",
    "The seal pops, the letter folds into a plane and banks above the next screen.",
    "cliff",
  ],
  [
    "The tide turns",
    "Goal → level",
    "A foamy wave washes away the question and leaves a fresh one on the shore.",
    "hibiscus",
  ],
  [
    "Next stop",
    "Roadmap → lesson",
    "A passing carriage reveals the temple at the next stop.",
    "train",
  ],
  [
    "Tea for two",
    "Correct answer",
    "Three tiles settle into a sentence. A check draws itself as the tea steams.",
    "cafe",
  ],
  [
    "A change in the weather",
    "Encouragement",
    "Raindrops spread into little pools of sunlight until the clouds clear.",
    "rain",
  ],
  [
    "Passport, please",
    "Lesson complete",
    "A stamp lands with a little kick and leaves a Day 01 seal in the book.",
    "sketching",
  ],
  [
    "Echo across the lake",
    "Speaking success",
    "A greeting travels between friends in ripples. Huahua gets a reply.",
    "chat",
  ],
  [
    "Market match",
    "Vocabulary",
    "The fruit bounces into the basket as the Mandarin and English cards snap together.",
    "market",
  ],
  [
    "Lantern festival",
    "Milestone",
    "One lantern lights the next. Golden sparks appear over the lake.",
    "sunset",
  ],
  [
    "Wish upon a boat",
    "Letter → plan",
    "The letter becomes a paper boat. Its wake opens into the learning plan.",
    "lagoon",
  ],
  [
    "Catch the wind",
    "Daily goal",
    "Huahua lets out the line and a kite lifts the daily goal into the sky.",
    "kite",
  ],
  [
    "A light to follow",
    "Schedule",
    "The lighthouse sweeps across the bay, lighting up three practice days.",
    "beacon",
  ],
  [
    "Full bloom",
    "Correct answer",
    "A hibiscus opens petal by petal around a hand-drawn check.",
    "hibiscus",
  ],
  [
    "Five little stars",
    "Vocabulary",
    "Each new word lights a star. Together they trace a constellation.",
    "night",
  ],
  [
    "Count the catch",
    "Counting practice",
    "Three fish leap from the bay. Count along in Mandarin.",
    "jetty",
  ],
  [
    "After the rain",
    "Successful retry",
    "Five bands of colour arc over the falls on a second try.",
    "falls",
  ],
  [
    "Through the grove",
    "Lesson transition",
    "Bamboo closes like a curtain, then parts to reveal a hidden waterfall.",
    "bamboo",
  ],
  [
    "Fresh from the steamer",
    "Sentence building",
    "Three buns float up in clouds of steam and settle into a sentence.",
    "dumplings",
  ],
  [
    "Chart the islands",
    "Roadmap",
    "A route winds through the islands, planting a pin at each stop.",
    "chart",
  ],
  [
    "Tomorrow’s promise",
    "Letter sent",
    "The sun lights the bay as a final seal confirms the letter is on its way.",
    "dawn",
  ],
];
const art = (name: string) =>
  name === "cliff"
    ? "/onboarding/upgrade-hero-capybara-cliff.webp"
    : "/onboarding/motion-studies/" + name + ".webp";
const ink = "#59351f",
  jade = "#116b59",
  gold = "#ffbe46",
  paper = "#fffbef";
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const times = (n: number, f: (i: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{f(i)}</g>);
export function Scene({
  i,
  t,
  decorative = false,
}: {
  i: number;
  t: number;
  decorative?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const p = (a: number, b: number) => clamp((t - a) / (b - a));
  const e = (a: number, b: number) => {
    const x = p(a, b);
    return x * x * (3 - 2 * x);
  };
  const pop = (a: number, b: number) => {
    const x = p(a, b) - 1;
    return 1 + 3 * x * x * x + 2 * x * x;
  };
  const pos = (x: number, y: number, k = 1, r = 0) =>
    "translate(" + x + " " + y + ") rotate(" + r + ") scale(" + k + ")";
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  // Cached SVG images can finish before hydration installs load listeners.
  useEffect(() => {
    if (decorative) return;
    let live = true;
    const names =
      i === 1
        ? ["hibiscus", "temple-walk"]
        : i === 6
          ? ["chat"]
          : i === 17
            ? ["dumplings"]
            : [];
    for (const name of names) {
      const image = new Image();
      image.src = art(name);
      image
        .decode()
        .then(() => {
          if (live) setLoaded((old) => ({ ...old, [name]: true }));
        })
        .catch(() => {
          /* no portrait, no speech */
        });
    }
    return () => {
      live = false;
    };
  }, [i, decorative]);
  const bg = (n: string) => (
    <image
      href={art(n)}
      width="480"
      height="300"
      preserveAspectRatio="xMidYMid slice"
    />
  );
  const label = (
    text: string,
    x: number,
    y: number,
    size = 20,
    color = ink,
  ) => (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={color}
      fontWeight="800"
      textAnchor="middle"
    >
      {text}
    </text>
  );
  const flash = (x: number, y: number, a: number) =>
    times(12, (j) => {
      const k = p(a + (j % 3) * 0.018, a + 0.26),
        d = 24 + k * 95,
        theta = j * 2.4;
      return (
        <path
          transform={pos(
            x + d * Math.cos(theta),
            y + d * Math.sin(theta),
            Math.sin(k * Math.PI) * ((j % 3) + 2) * 0.35,
            k * 100,
          )}
          fill={[gold, "#fffdea", "#f68a53"][j % 3]}
          d="M0 -11Q1 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11"
        />
      );
    });
  const note = (
    <g stroke="#c79b65" strokeWidth="1.3">
      <rect x="-84" y="-49" width="168" height="98" rx="7" fill={paper} />
      <path d="M-82 46L0 -10L82 46" fill="#f9e4ba" />
      <path d="M-82 -46Q-6 23 0 17Q6 23 82 -46" fill="#fff4d9" />
      <circle r="16" cy="9" fill="#c95332" />
      {label("心", 0, 15, 17, paper)}
    </g>
  );
  const plan = (a: number) =>
    decorative ? null : (
      <g transform={pos(0, 320 - 169 * e(a, a + 0.15))}>
        <path d="M0 20Q110 -12 240 8T480 12V160H0Z" fill={paper} />
        {label("Your Mandarin journey", 240, 53, 25)}
        {label("10 minutes a day  ·  5 days a week", 240, 80, 15, jade)}
        <rect x="135" y="96" width="210" height="39" rx="20" fill={jade} />
        {label("See my plan", 240, 121, 16, "white")}
      </g>
    );
  // Status captions never point at scenery. Speech is tied to a specific portrait.
  const caption = (text: string, x: number, y: number, a: number, w = 160) =>
    decorative ? null : (
      <g transform={pos(x, y, pop(a, a + 0.13))}>
        <rect x={-w / 2} y="-26" width={w} height="52" rx="19" fill={paper} />
        {label(text, 0, 7, 20)}
      </g>
    );
  const speech = (
    speaker: keyof typeof portraits,
    text: string,
    a: number,
    w: number,
  ) => {
    const [painting, x, y, tip] = portraits[speaker];
    if (decorative || !loaded[painting] || t <= a) return null;
    return (
      <g
        data-speaker={speaker}
        data-portrait={painting}
        transform={pos(x, y, pop(a, a + 0.13))}
      >
        <rect x={-w / 2} y="-26" width={w} height="52" rx="19" fill={paper} />
        <path d={`M${tip - 12} 23l12 22 10-22Z`} fill={paper} />
        {label(text, 0, 7, 20)}
      </g>
    );
  };
  const k = e(0.36, 0.79),
    u = e(0.2, 0.68),
    v = e(0.45, 0.82);
  return (
    <svg viewBox="0 0 480 300" aria-hidden="true">
      <defs>
        <linearGradient id={id + "wash"} x2="0" y2="1">
          <stop stopColor="#00586c" />
          <stop offset="1" stopColor="#214c63" stopOpacity=".05" />
        </linearGradient>
        <radialGradient id={id + "light"}>
          <stop stopColor="#fff8ae" />
          <stop offset="1" stopColor="#ffa527" stopOpacity="0" />
        </radialGradient>
      </defs>
      {i === 0 ? (
        <g transform={pos(0, -82 * e(0.53, 0.8), 1 + 0.28 * e(0.53, 0.8))}>
          {bg("cliff")}
        </g>
      ) : (
        bg(ideas[i][3])
      )}
      {i === 0 && (
        <>
          <rect
            width="480"
            height="300"
            fill={"url(#" + id + "wash)"}
            opacity={0.62 - 0.48 * k}
          />
          <g
            transform={pos(
              240,
              144 + 12 * e(0.16, 0.28),
              1 - e(0.28, 0.39),
              -6 + 16 * e(0.15, 0.32),
            )}
          >
            {note}
          </g>
          {flash(240, 150, 0.26)}
          <g opacity={1 - e(0.31, 0.4)}>
            {!decorative &&
              label("A letter to future me", 240, 61, 23, "white")}
          </g>
          <path
            d="M240 155Q132 45 251 63T390 76"
            fill="none"
            stroke="white"
            strokeWidth="2.6"
            strokeDasharray="4 7"
            opacity={0.9 * k}
          />
          <g
            transform={pos(
              240 - 95 * Math.sin(k * Math.PI) + 150 * k * k,
              155 - 92 * Math.sin(k * 2.15),
              pop(0.32, 0.45) * (1.25 - 0.66 * k),
              -116 + 126 * k,
            )}
          >
            <path fill="#fff9e5" d="M-62 -34L75 0 -58 33 -30 0Z" />
            <path fill="#e4ad63" d="M-30 0L75 0 -18 12 -46 38Z" />
            <path fill="#fff3cd" d="M-18 12L75 0 -44 39Z" />
          </g>
          {plan(0.65)}
        </>
      )}
      {i === 1 && (
        <>
          {t < 0.29 && speech("garden", "Why Mandarin?", -0.15, 198)}
          <clipPath id={id + "wave"}>
            <rect width="480" height={300 * Number(t > 0.445)} />
          </clipPath>
          <g clipPath={"url(#" + id + "wave)"}>
            {bg("temple-walk")}
            {speech("temple", "What’s your level?", 0.68, 224)}
          </g>
          {times(4, (j) => (
            <g
              transform={pos(
                -60,
                400 - 950 * e(0.1 + j * 0.022, 0.7 + j * 0.022),
              )}
            >
              <path
                d={
                  "M0 0 Q100 " +
                  (-110 + 50 * Math.sin(t * 10)) +
                  " 260 0 T610 0V445H0Z"
                }
                stroke="#fffdf0"
                strokeWidth="7"
                fill={["#a8dfd5", "#40b5b8", "#1b909f", "#74d3c7"][j]}
              />
              {times(15, (n) => (
                <circle
                  cx={n * 43}
                  cy={50 + 30 * Math.sin(n + t * 10)}
                  r={(n % 6) + 2}
                  fill="white"
                  opacity=".55"
                />
              ))}
            </g>
          ))}
        </>
      )}
      {i === 2 && (
        <>
          {t > 0.45 && bg("temple-walk")}
          <g transform={pos(520 - 1250 * e(0.18, 0.73), 0)}>
            <rect width="720" height="300" fill="#efe0bc" />
            <path d="M0 228H720" stroke={jade} strokeWidth="39" />
            {times(5, (j) => (
              <g transform={pos(144 * j + 12, 52)}>
                <rect width="120" height="130" rx="21" fill="#5f939b" />
                <path d="M14 103L84 12H105L29 117Z" fill="#b5dde1" />
              </g>
            ))}
          </g>
          <g
            display={decorative ? "none" : undefined}
            transform={pos(
              325,
              71 - 138 * e(0.02, 0.23) + 138 * pop(0.66, 0.84),
            )}
          >
            <rect x="-120" y="-33" width="240" height="66" rx="9" fill={jade} />
            {label(t < 0.45 ? "Next stop" : "Lesson 01", 0, -7, 13, "#ffe7a6")}
            {label(
              t < 0.45 ? "旅行  ·  Travel" : "Finding your way",
              0,
              17,
              21,
              "white",
            )}
          </g>
        </>
      )}
      {i === 3 && (
        <>
          {!decorative &&
            times(3, (j) => {
              const q = pop(0.09 + j * 0.09, 0.29 + j * 0.09);
              return (
                <g
                  transform={pos(
                    142 + j * 98,
                    335 - 99 * q,
                    1,
                    (-1 + j) * 24 * (1 - q),
                  )}
                >
                  <rect
                    x="-45"
                    y="-30"
                    width="90"
                    height="60"
                    rx="14"
                    fill={paper}
                    stroke="#e3bb89"
                  />
                  {label(["我", "想喝", "茶"][j], 0, 9, 25, jade)}
                </g>
              );
            })}
          <g transform={pos(336, 110, pop(0.42, 0.56))}>
            <circle r="51" fill={jade} />
            <path
              d="M-24 0Q-13 9 -8 22Q8 -6 29 -24"
              stroke={paper}
              strokeWidth="10"
              fill="none"
              strokeLinecap="round"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={1 - e(0.52, 0.68)}
            />
          </g>
          {flash(336, 110, 0.58)}
          {times(3, (j) => (
            <path
              transform={pos(158 + j * 6, 177 - 60 * ((t + j * 0.2) % 1))}
              d="M0 0Q-9 -9 0 -18T0 -36"
              stroke="white"
              fill="none"
              strokeWidth="3"
              opacity={Math.sin(Math.PI * ((t + j * 0.2) % 1))}
            />
          ))}
        </>
      )}
      {i === 4 && (
        <>
          {times(35, (j) => (
            <path
              d="M0 0l-5 15"
              stroke="white"
              strokeWidth="2"
              opacity={0.7 * (1 - u)}
              transform={pos((j * 83) % 480, ((j * 177 + t * 630) % 340) - 22)}
            />
          ))}
          <clipPath id={id + "sun"}>
            {Array.from({ length: 7 }, (_, j) => (
              <circle
                key={j}
                cx={(j * 157) % 470}
                cy={(j * 91) % 300}
                r={310 * e(0.11 + j * 0.055, 0.68 + j * 0.037)}
              />
            ))}
          </clipPath>
          <g clipPath={"url(#" + id + "sun)"}>{bg("cliff")}</g>
          <circle cx="365" cy="55" r={120 * u} fill={"url(#" + id + "light)"} />
          {caption("One step at a time", 317, 147, 0.66, 215)}
        </>
      )}
      {i === 5 && (
        <>
          <g transform={pos(310, 370 - 220 * e(0.04, 0.25), 0.89, -5)}>
            <rect
              x="-148"
              y="-95"
              width="296"
              height="190"
              rx="6"
              fill={paper}
            />
            <rect
              x="-137"
              y="-84"
              width="274"
              height="168"
              rx="5"
              stroke="#daba81"
              fill="none"
            />
            {label("ISLAND PASSPORT", 0, -52, 15, jade)}
            {label("First lesson", -59, 0, 19)}
            {label("50 / 50 XP", -59, 33, 17, jade)}
            <g opacity={Number(t > 0.46)} transform={pos(68, 15, 1, 16)}>
              <circle
                r="58"
                fill="none"
                stroke="#c65532"
                strokeWidth="4"
                strokeDasharray="17 1 24 2"
              />
              <circle r="50" fill="none" stroke="#c65532" />
              {label("完成", 0, 3, 30, "#b8462b")}
              {label("DAY 01", 0, 27, 13, "#b8462b")}
            </g>
          </g>
          <g
            transform={pos(
              374,
              151 - 340 * (1 - e(0.29, 0.46) + e(0.51, 0.7)),
              1,
              -6,
            )}
          >
            <rect
              x="-72"
              y="-35"
              width="144"
              height="48"
              rx="10"
              fill="#8b4e28"
            />
            <path d="M-27 -34V-60A41 41 0 1 1 27 -60V-34Z" fill="#bf783c" />
          </g>
          {flash(374, 150, 0.46)}
        </>
      )}
      {i === 6 && (
        <>
          {speech("friend", "你好！", 0.03, 112)}
          {times(5, (j) => {
            const q = p(0.13 + j * 0.043, 0.52 + j * 0.043);
            return (
              <path
                transform={pos(
                  193 + q * 93,
                  131,
                  0.35 + Math.sin(q * Math.PI),
                  0,
                )}
                d="M0 -30Q18 0 0 30"
                stroke={paper}
                opacity={Math.sin(q * Math.PI)}
                strokeWidth="5"
                fill="none"
                strokeLinecap="round"
              />
            );
          })}
          {speech("reply", "你好呀！", 0.52, 140)}
          {flash(342, 61, 0.6)}
          <g
            display={decorative ? "none" : undefined}
            transform={pos(240, 340 - 92 * pop(0.66, 0.85))}
          >
            <rect
              x="-125"
              y="-24"
              width="250"
              height="48"
              rx="24"
              fill={jade}
            />
            {label("You said hello!", 0, 6, 19, paper)}
          </g>
        </>
      )}
      {i === 7 && (
        <>
          {times(3, (j) => {
            const q = p(0.01 + j * 0.09, 0.46 + j * 0.09);
            return (
              <g
                transform={pos(
                  460 - 159 * q + j * 35,
                  140 + 50 * q - 101 * Math.sin(q * Math.PI) - 16 * (j % 2),
                  0.9,
                  200 * q,
                )}
              >
                <circle
                  r="25"
                  fill="#fb982e"
                  stroke="#d56519"
                  strokeWidth="2"
                />
                <path
                  d="M-18 2Q-16 -14 -4 -17"
                  fill="none"
                  stroke="#ffd667"
                  strokeWidth="5"
                />
                <path d="M0 -24Q-7 -43 24 -35Q17 -19 0 -24" fill={jade} />
              </g>
            );
          })}
          <path
            d="M260 191H417L392 260H285Z"
            fill="#b87a3b"
            stroke="#88512c"
            strokeWidth="4"
          />
          {times(4, (j) => (
            <path
              d={
                "M" +
                (268 + 5 * j) +
                " " +
                (199 + j * 15) +
                "h" +
                (140 - 10 * j)
              }
              stroke="#efb95e"
              strokeWidth="6"
            />
          ))}
          {!decorative &&
            times(2, (j) => (
              <g
                transform={pos(
                  338 + (2 * j - 1) * (340 - 282 * pop(0.49, 0.68)),
                  60,
                )}
              >
                <rect
                  x="-56"
                  y="-26"
                  width="112"
                  height="52"
                  rx="12"
                  fill={j ? jade : paper}
                />
                {label(j ? "Orange" : "橙子", 0, 7, 20, j ? paper : ink)}
              </g>
            ))}
          {flash(338, 78, 0.67)}
        </>
      )}
      {i === 8 && (
        <>
          <rect
            width="480"
            height="300"
            fill="#21214d"
            opacity={0.52 * e(0, 0.45)}
          />
          {times(7, (j) => {
            const q = e(0.04 + j * 0.045, 0.79 + j * 0.026);
            return (
              <g
                transform={pos(
                  34 + j * 68 + 11 * Math.sin(6 * t + j),
                  346 - q * (295 - (j % 3) * 44),
                  0.62 + (j % 3) * 0.16,
                  Math.sin(8 * t + j) * 7,
                )}
              >
                <circle r="74" fill={"url(#" + id + "light)"} />
                <path
                  d="M-23 -23Q-29 0 -14 30H14Q29 0 23 -23Q0 -32 -23 -23"
                  fill="#ff983e"
                  stroke="#ffd169"
                  strokeWidth="2"
                />
                <ellipse
                  cy="5"
                  rx="19"
                  ry="23"
                  fill={"url(#" + id + "light)"}
                />
                <path d="M-14 30H14" stroke={ink} strokeWidth="4" />
              </g>
            );
          })}
          {flash(218, 97, 0.55)}
          {flash(385, 48, 0.66)}
          <g opacity={v}>
            {!decorative && label("Your first 50 XP", 240, 246, 27, paper)}
          </g>
        </>
      )}
      {i === 9 && (
        <>
          <g transform={pos(240, 120, 1 - e(0.13, 0.33), -6)}>{note}</g>
          <g
            transform={pos(
              240 - 135 * v,
              116 + 82 * Math.sin(v * 3.3) - 16 * v,
              pop(0.22, 0.39) * (1 - 0.35 * v),
              6 * Math.sin(t * 16),
            )}
          >
            <ellipse
              cy="33"
              rx="102"
              ry="8"
              fill="none"
              stroke="#62afac"
              strokeWidth="3"
            />
            <path d="M-49 4L-6 -59L51 4Z" fill="#fff4c8" stroke="#cfa464" />
            <path d="M-6 -59L12 4H52Z" fill="#df9c50" />
            <path d="M-91 -21L62 30H-48Z" fill="#f1bb74" stroke="#b67445" />
            <path d="M91 -21L-48 30H48Z" fill={paper} stroke="#c98e52" />
            {label("心", 29, 22, 18, "#c75830")}
          </g>
          {times(3, (j) => (
            <path
              d={
                "M0 " +
                (326 + 27 * j - 127 * Math.sin(v * Math.PI)) +
                "q70 -30 160 0t160 0t170 0v180H0"
              }
              fill={["#c7f1e2", "#68c4be", "#278f99"][j]}
              stroke="white"
              strokeWidth="4"
            />
          ))}
          {plan(0.69)}
          <g opacity={v}>{label("Letter sent!", 303, 88, 25, ink)}</g>
        </>
      )}

      {i === 10 &&
        (() => {
          const x = 225 + 134 * e(0.06, 0.72) + 24 * Math.sin(9 * t),
            y = 213 - 136 * e(0.03, 0.68) + 12 * Math.cos(12 * t);
          return (
            <>
              <path
                d={`M166 189 Q205 213 ${x} ${y}`}
                stroke="#734c25"
                strokeWidth="1.6"
                fill="none"
              />
              <g
                transform={pos(x, y, 0.6 + 0.4 * u, 13 * Math.cos(t * 12) + 17)}
              >
                <path
                  d="M0 45q-42 44 0 76"
                  stroke={paper}
                  strokeWidth="2"
                  fill="none"
                />
                {times(3, (j) => (
                  <path
                    d="M-11 -6L11 6V-6L-11 6Z"
                    transform={pos(
                      -14 - j * 3,
                      61 + j * 21,
                      1,
                      18 * Math.sin(t * 16 - j),
                    )}
                    fill={j === 1 ? paper : "#ec7641"}
                  />
                ))}
                <path
                  d="M0 -46L40 -9 0 49 -40 -9Z"
                  fill="#e5552a"
                  stroke={paper}
                  strokeWidth="2"
                />
                <path d="M0 -46L40 -9H-40L0 49Z" fill="#ffd269" />
                <path d="M0 -46V49M-40 -9H40" stroke={paper} strokeWidth="2" />
              </g>
              {caption("10 min a day", 170, 53, 0.57, 168)}
            </>
          );
        })()}
      {i === 11 && (
        <>
          <rect width="480" height="300" fill="#16254c" opacity={0.52 * u} />
          <g transform={pos(380, 72, 1, -38 + 65 * e(0.07, 0.69))}>
            <path d="M0 0L-470 -104V104Z" fill="#ffec9b" opacity=".37" />
            <path d="M0 0L-470 -52V52Z" fill="#fff6bf" opacity=".33" />
          </g>
          <circle
            cx="380"
            cy="72"
            r={18 + 42 * u}
            fill={"url(#" + id + "light)"}
          />
          {!decorative &&
            times(3, (j) => (
              <g
                transform={pos(
                  100 + j * 96,
                  63,
                  pop(0.4 + j * 0.08, 0.53 + j * 0.08),
                )}
              >
                <circle r="29" fill={paper} />
                {label(["周一", "周三", "周五"][j], 0, 6, 17, jade)}
              </g>
            ))}
          {caption("Plan ready", 303, 220, 0.68)}
        </>
      )}
      {i === 12 && (
        <>
          <g transform={pos(330, 137, pop(0.04, 0.31), -33 + 42 * u)}>
            {times(8, (j) => (
              <g
                transform={pos(
                  0,
                  0,
                  pop(0.06 + j * 0.042, 0.32 + j * 0.042),
                  45 * j,
                )}
              >
                <path
                  d="M0 3Q-60 -74 -15 -78Q23 -102 31 -64Q33 -30 0 3"
                  fill={j % 2 ? "#f37858" : "#ef5741"}
                  stroke="#ffaf7a"
                  strokeWidth="2"
                />
                <path
                  d="M0 0Q-16 -33 -9 -65L4 -24L14 -56L8 -5"
                  fill="#c33d2d"
                  opacity=".54"
                />
              </g>
            ))}
            <circle r={41 * pop(0.41, 0.6)} fill="#ffda70" />
          </g>
          <path
            d="M310 137l14 15 28-34"
            stroke={ink}
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - e(0.53, 0.71)}
          />
          {flash(330, 137, 0.56)}
          {caption("答对了！", 143, 54, 0.63, 128)}
        </>
      )}
      {i === 13 && (
        <>
          <path
            d="M103 94L174 51L249 108L329 39L410 89"
            stroke="#fff6bb"
            strokeWidth="2"
            fill="none"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - e(0, 0.78)}
          />
          {[
            [103, 94],
            [174, 51],
            [249, 108],
            [329, 39],
            [410, 89],
          ].map(([x, y], j) => (
            <g
              key={j}
              transform={pos(x, y, pop(0.02 + j * 0.155, 0.16 + j * 0.155))}
            >
              <circle r="36" fill={"url(#" + id + "light)"} />
              <path
                d="M0 -22Q2 -2 17 0Q2 2 0 22Q-2 2 -17 0Q-2 -2 0 -22"
                fill={paper}
              />
            </g>
          ))}
          {caption("5 words learned", 317, 209, 0.71, 197)}
        </>
      )}
      {i === 14 && (
        <>
          {times(3, (j) => {
            const q = p(0.025 + j * 0.15, 0.52 + j * 0.15);
            return (
              <g>
                <ellipse
                  cx={393 - j * 48}
                  cy={220 + j * 14}
                  rx={65 * q}
                  ry={13 * q}
                  stroke="white"
                  strokeWidth="3"
                  fill="none"
                  opacity={Math.sin(q * 3.14)}
                />
                <g
                  transform={pos(
                    240 - j * 13 + q * (153 - j * 35),
                    220 + j * 14 - 125 * Math.sin(q * Math.PI),
                    Math.min(1, Math.sin(q * Math.PI) * 5),
                    -62 + q * 131,
                  )}
                >
                  <path
                    d="M-17 0Q4 -25 26 0Q4 22 -17 0L-31 13L-28 -14Z"
                    fill={j === 1 ? "#ed6636" : "#ffb536"}
                    stroke="#fff1be"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M-9 -7Q4 0 -9 7"
                    fill="none"
                    stroke={paper}
                    strokeWidth="6"
                  />
                  <circle cx="14" cy="-2" r="2.5" fill={ink} />
                </g>
              </g>
            );
          })}
          {!decorative &&
            times(3, (j) => (
              <g
                transform={pos(
                  238 + j * 76,
                  53,
                  pop(0.2 + j * 0.15, 0.35 + j * 0.15),
                )}
              >
                <circle r="28" fill={jade} stroke={paper} strokeWidth="3" />
                {label(["一", "二", "三"][j], 0, 8, 25, paper)}
              </g>
            ))}
          {flash(391, 54, 0.67)}
        </>
      )}
      {i === 15 && (
        <>
          {times(22, (j) => (
            <path
              d="M0 0l-3 20"
              transform={pos(
                290 + ((j * 31) % 89),
                ((j * 81 + t * 540) % 146) + 24,
                0.45 + (j % 4) * 0.17,
                10,
              )}
              stroke="#fff"
              opacity=".72"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ))}
          {times(5, (j) => (
            <path
              d={`M${210 + 8 * j} 190a${117 - 8 * j} ${117 - 8 * j} 0 0 1 ${234 - 16 * j} 0`}
              fill="none"
              stroke={
                ["#ff8467", "#ffd566", "#aadf80", "#5ad7d2", "#8b91dc"][j]
              }
              strokeWidth="9"
              strokeLinecap="round"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={1 - e(0.02 + 0.04 * j, 0.53 + 0.04 * j)}
            />
          ))}
          {flash(414, 182, 0.55)}
          {caption("Nice recovery!", 331, 202, 0.59, 183)}
        </>
      )}
      {i === 16 && (
        <>
          {t > 0.48 && bg("falls")}
          {times(10, (j) => {
            const q =
              e(0.04 + 0.023 * j, 0.28 + 0.023 * j) -
              e(0.51 + j * 0.023, 0.76 + j * 0.023);
            return (
              <g transform={pos(52 * j - 8, 350 * (1 - q), 1, 0)}>
                <rect
                  x="-29"
                  y="-42"
                  width="60"
                  height="388"
                  rx="13"
                  fill={["#326c3b", "#508b44", "#7eac4d"][j % 3]}
                />
                <path
                  d="M-18 -30V325"
                  stroke="#bed878"
                  opacity=".45"
                  strokeWidth="8"
                />
                {times(4, (n) => (
                  <path
                    transform={pos(0, n * 105 + (j % 2) * 43)}
                    d="M-29 0Q0 9 29 0"
                    fill="none"
                    stroke="#c9d483"
                    strokeWidth="6"
                  />
                ))}
              </g>
            );
          })}
          {caption("Time to practice", 315, 68, 0.78, 190)}
        </>
      )}
      {i === 17 && (
        <>
          {times(3, (j) => {
            const q = e(0.02 + j * 0.15, 0.49 + j * 0.15);
            return (
              <g>
                <path
                  transform={pos(335 + j * 23, 188 - 77 * q)}
                  d="M0 0q15 -10 0 -23t0 -26"
                  fill="none"
                  stroke="white"
                  strokeWidth="5"
                  opacity={0.76 * Math.sin(q * Math.PI)}
                  strokeLinecap="round"
                />
                <g
                  transform={pos(
                    360 + (j * 94 - 144) * q,
                    185 - 105 * q - 12 * Math.sin(q * Math.PI),
                    pop(0.045 + j * 0.15, 0.25 + j * 0.15),
                    12 * (1 - q),
                  )}
                >
                  <path
                    d="M-41 4Q-38 -20 -9 -29Q0 -40 11 -28Q42 -17 41 8Q40 27 0 27Q-38 27 -41 4"
                    fill={paper}
                    stroke="#dcac63"
                    strokeWidth="2"
                  />
                  {label(["我", "想吃", "包子"][j], 0, 8, 22)}
                </g>
              </g>
            );
          })}
          {speech("stall", "I’d like a bun.", 0.72, 148)}
        </>
      )}
      {i === 18 && (
        <>
          <path
            d="M197 243Q433 241 365 178T244 127T395 66"
            stroke="#674026"
            strokeWidth="6"
            fill="none"
            opacity=".48"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - e(0.04, 0.81)}
          />
          <path
            d="M197 243Q433 241 365 178T244 127T395 66"
            stroke={paper}
            strokeWidth="4"
            fill="none"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - e(0.04, 0.81)}
          />
          {[
            [197, 243],
            [365, 178],
            [244, 127],
            [395, 66],
          ].map(([x, y], j) => (
            <g key={j} transform={pos(x, y, pop(j * 0.226, 0.15 + j * 0.226))}>
              <path
                d="M0 0Q-42 -46 0 -50Q42 -46 0 0"
                fill={j === 3 ? "#ce5034" : jade}
                stroke={paper}
                strokeWidth="3"
              />
              {label(String(j + 1), 0, -24, 17, paper)}
            </g>
          ))}
          {flash(395, 59, 0.73)}
        </>
      )}
      {i === 19 && (
        <>
          <rect
            width="480"
            height="300"
            fill="#192341"
            opacity={0.55 * (1 - u)}
          />
          <circle
            cx="260"
            cy="133"
            r={145 * u}
            fill={"url(#" + id + "light)"}
            opacity=".75"
          />
          <g
            transform={pos(
              256 + 81 * u,
              198 - 144 * u,
              0.56 + u * 0.14,
              -8 + 12 * u,
            )}
          >
            {note}
            <g transform={pos(50, -26, pop(0.61, 0.78), 18)}>
              <circle r="24" fill={jade} stroke={paper} strokeWidth="3" />
              <path
                d="M-12 0l9 10 17-20"
                fill="none"
                stroke="white"
                strokeWidth="5"
              />
            </g>
          </g>
          {flash(358, 46, 0.63)}
          <g transform={pos(240, 358 - 115 * pop(0.63, 0.86))}>
            <rect
              x="-163"
              y="-27"
              width="326"
              height="54"
              rx="27"
              fill={paper}
            />
            {label("See you tomorrow, Huahua!", 0, 7, 20, jade)}
          </g>
        </>
      )}
    </svg>
  );
}
