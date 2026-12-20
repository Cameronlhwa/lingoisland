import { Star } from "lucide-react";

const STAR_COLOR = "#F5A524";

export function Stars({ rating, size = 22 }: { rating: number; size?: number }) {
  const row = (filled: boolean) =>
    Array.from({ length: 5 }, (_, index) => (
      <Star key={index} size={size} strokeWidth={1.6} color={STAR_COLOR} fill={filled ? STAR_COLOR : "none"} className="shrink-0" />
    ));
  return (
    <span className="relative inline-flex" aria-hidden>
      <span className="flex gap-0.5">{row(false)}</span>
      <span className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden" style={{ width: `${(rating / 5) * 100}%` }}>
        {row(true)}
      </span>
    </span>
  );
}
