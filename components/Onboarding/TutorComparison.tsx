import { SITE_RATING } from "@/lib/onboarding/personalized/socialProof";
import { Stars } from "./Stars";
import { Check } from "lucide-react";
import { monthlyCents, yearlyCents } from "./offerPrices";
import s from "./TutorComparison.module.css";

function ScrollingCapy() {
  const art = "/onboarding/compare-scroll.webp";
  return <svg className={s.art} viewBox="-180 28 1560 1024" aria-hidden="true">
    <svg width="1200" height="1024" overflow="hidden">
      <image href={art} width="1536" height="1024"/>
    </svg>
    {/* Clip the repeating lesson feed inside the phone bezel. */}
    <svg x="142" y="210" width="348" height="696" overflow="hidden">
      <g className={s.feed}>
        {["你", "好", "学", "习", "你", "好", "学"].map((word, i) => (
          <g key={i} transform={`translate(0 ${i * 320})`}>
            <rect width="348" height="298" rx="44" fill={i % 2 ? "#ffd896" : "#a9e4c8"}/>
            <text x="174" y="221" fontSize="206" fontWeight="700" textAnchor="middle" fill="#154e3e">{word}</text>
          </g>
        ))}
      </g>
    </svg>
    {/* Rotate the separate painted paw around the elbow. */}
    <g className={s.paw}>
      <svg x="306" y="670" width="548" height="250" viewBox="1227 403 309 141" overflow="hidden">
        <image href={art} width="1536" height="1024"/>
      </svg>
    </g>
  </svg>;
}

export default function TutorComparison({ yearly, subline, meetingMinutes }: { yearly: boolean; subline: string; meetingMinutes?: number }) {
  const daily = Math.round((yearly ? yearlyCents : monthlyCents * 12) / 365);
  return <>
    <p className={s.subtitle}>{meetingMinutes ? `Practice for team meetings in ${meetingMinutes} minutes a day.` : subline}</p>
    <div className={s.cards} data-testid="tutor-comparison">
      <div className={s.card}>
        <svg className={s.art} viewBox="0 0 320 210" aria-hidden="true">
          <image href="/onboarding/compare-tutor.webp" width="320" height="210"/>
        </svg>
        <h2>Private tutoring</h2>
        <strong>$40</strong>
        for one hour
        <small>Example rate</small>
      </div>
      <div className={s.card}>
        <ScrollingCapy/>
        <h2>LingoIsland</h2>
        <strong aria-live="polite">{daily}¢</strong>
        per day
      </div>
    </div>
    <div className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-[#572e17]">
      <Stars rating={SITE_RATING} size={18} />
      <span>Rated {SITE_RATING} out of 5</span>
    </div>
    <ul aria-label="Membership benefits" className={s.perks}>
      <li><Check aria-hidden/>{meetingMinutes ? "Rehearse your next team update" : "Practice real conversations"}</li>
      <li><Check aria-hidden/>Get feedback on your tones</li>
    </ul>
  </>;
}
