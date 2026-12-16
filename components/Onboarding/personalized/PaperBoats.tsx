import s from "./Together.module.css";

// Both boats share the existing waterline with Huahua.
export function PaperBoats() {
  return (
    <div aria-hidden="true" className={s.friends}>
      {[false, true].map((right) => (
        <div key={String(right)} className={s.friend}>
          <svg viewBox="0 0 120 94" fill="none">
            <path
              d="M3 83Q26 89 52 85T117 82"
              stroke="#ffffef"
              strokeLinecap="round"
              strokeWidth="3"
            />
            <path d="M24 66 60 32 96 66Z" fill="#fff6ce" />
            <path d="M60 32 55 70 96 66Z" fill="#efcea0" />
            <path d="M6 53 94 80 25 80Z" fill="currentColor" />
            <path d="M114 53 25 80 94 80Z" fill="currentColor" />
            <path d="M114 53 25 80 94 80Z" fill="#673821" opacity=".19" />
            <path d="M6 53 60 69 114 53" stroke="#fff8df" strokeWidth="2" />
            <path
              className={s.heart}
              fill="#e15b4d"
              stroke="#fff6dc"
              strokeWidth="2.5"
              d="M60 27C56 24 43 16 46 9Q50 0 60 8Q70 0 74 9C77 16 64 24 60 27Z"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}
