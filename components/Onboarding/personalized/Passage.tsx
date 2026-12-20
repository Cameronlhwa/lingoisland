"use client";
import {
  createContext,
  useLayoutEffect,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  BriefcaseBusiness,
  GraduationCap,
  Heart,
  Plane,
  Coffee,
  Compass,
  Clock3,
} from "lucide-react";
import { playCelebrationSound, stopCelebrationSound } from "@/lib/pronunciation/celebration";
import { Fishing } from "./Fishing";
import { getInterest, goalLabel } from "@/lib/onboarding/personalized/goals";
import {
  STEP_ORDER,
  type StepId,
  type OnboardingAnswers,
} from "@/lib/onboarding/personalized/flow";
import type { StepProps } from "./stepTypes";
import s from "./Passage.module.css";

import { effect, type Cue, effectsPreference as preference, LessonEffects as Context } from "@/components/lessons/lessonEffects";
export { usePassage } from "@/components/lessons/lessonEffects";
export const usesPassage = (step: StepId) =>
  step === "commitment" ||
  STEP_ORDER.indexOf(step) <= STEP_ORDER.indexOf("first_lesson");

type Greeting = {hanzi:string;meaning:string};
const GreetingContext = createContext<((greeting:Greeting|null)=>void)|null>(null);
export function useGreeting({hanzi,meaning}:Greeting){
  const setGreeting = useContext(GreetingContext);
  useLayoutEffect(()=>{
    setGreeting?.({hanzi,meaning});
    return ()=>setGreeting?.(null);
  },[setGreeting,hanzi,meaning]);
}

type Round = { count: number; total: number };
const RoundProgress = createContext<((round: Round | null) => void) | null>(
  null,
);
export function useMatchProgress(count: number, total: number) {
  const report = useContext(RoundProgress);
  useEffect(() => {
    report?.({ count, total });
  }, [count, total, report]);
  useEffect(() => () => report?.(null), [report]);
}
const LessonProgress = createContext<
  ((progress: number | null) => void) | null
>(null);
export function useLessonProgress(percent: number) {
  const report = useContext(LessonProgress);
  useEffect(() => {
    report?.(percent);
  }, [report, percent]);
  useEffect(() => () => report?.(null), [report]);
}
const icons = {
  work: BriefcaseBusiness,
  school: GraduationCap,
  heritage: Heart,
  travel: Plane,
  everyday: Coffee,
  other: Compass,
};
type Props = {
  step: StepId;
  navReady: boolean;
  answers: OnboardingAnswers;
  children: ReactNode;
} & Pick<StepProps, "back" | "progress">;
export function Passage({ step, navReady, answers, back, progress, children }: Props) {
  const [muted, setMuted] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const dust = useRef<AudioBuffer | null>(null);
  const loadingDust = useRef(false);
  const playingDust = useRef<AudioBufferSourceNode | null>(null);
  // Decode ahead of the checkmark. A slow or unavailable asset must never
  // delay the graph or play after the learner has moved on.
  const prepareDust = useCallback((ctx: AudioContext) => {
    if (dust.current || loadingDust.current) return;
    loadingDust.current = true;
    void fetch("/onboarding/fairy-dust.mp3")
      .then(response => {
        if (!response.ok) throw new Error("Sound unavailable");
        return response.arrayBuffer();
      })
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => { dust.current = buffer; })
      .catch(() => {})
      .finally(() => { loadingDust.current = false; });
  }, []);
  const stopDust = useCallback(() => {
    playingDust.current?.stop();
    playingDust.current = null;
  }, []);
  useEffect(() => {
    if (!muted && audio.current && (step === "building" || step === "reflect")) {
      prepareDust(audio.current);
    }
    return stopDust;
  }, [step, muted, prepareDust, stopDust]);
  const previous = useRef(step);
  const reverse =
    STEP_ORDER.indexOf(previous.current) > STEP_ORDER.indexOf(step);
  const hover = useRef<HTMLElement | null>(null);
  function over(target: HTMLElement | null) {
    if (hover.current === target) return;
    if (hover.current) delete hover.current.dataset.over;
    if (target) target.dataset.over = "true";
    hover.current = target;
  }
  const [splash, signal] = useState(0);
  const [greeting,setGreeting]=useState<Greeting|null>(null);
  const [round, reportRound] = useState<Round | null>(null);
  const lesson = step === "first_lesson";
  const [percent, report] = useState<number | null>(null);
  const inLesson = lesson && percent !== null;
  const { index, total } = progress;
  const progressRatio = round
    ? round.count / Math.max(1, round.total)
    : lesson
      ? (percent ?? 0) / 100
      : step === "reflect"
        ? 1
        : (index - 1) / Math.max(1, total - 2);
  const { minutes, days } = answers.availability;
  const goal = answers.goal.primary;
  const Icon = goal ? icons[goal] : Compass;
  const building = step === "building";
  const planning = step === "availability" || building;
  const selectedTopic = answers.interests.keys.at(-1);
  const topic = selectedTopic ? getInterest(selectedTopic)?.label : null;
  const pace = [
    minutes && (minutes === "60_plus" ? "60+" : minutes) + " min",
    days && (days === "varies" ? "Flexible" : days + " days/week"),
  ]
    .filter(Boolean)
    .join(" · ");
  const tag = planning
    ? pace
    : step === "interests" && topic
      ? topic
      : step === "goal" && answers.goal.secondary
        ? "2 goals"
        : goal
          ? goalLabel(goal)
          : "";
  useEffect(() => {
    try {
      setMuted(localStorage.getItem(preference) === "yes");
    } catch {}
    return () => {
      void audio.current?.close().catch(() => {});
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    if (step === "first_lesson" && !muted) return stopCelebrationSound;
  }, [step, muted]);
  const play = useCallback(
    (cue: Cue) => {
      if (muted || document.hidden) return;
      // FirstLessonStep unlocks and preloads this effect on pointer down.
      if (lesson && cue === "fairyDust") {
        void playCelebrationSound();
        return;
      }
      if (!audio.current || audio.current.state !== "running") return;
      try {
        if (cue === "fairyDust") {
          if (!dust.current) return;
          stopDust();
          const ctx = audio.current;
          const source = ctx.createBufferSource();
          source.buffer = dust.current;
          const volume = ctx.createGain();
          volume.gain.value = 0.35;
          source.connect(volume).connect(ctx.destination);
          playingDust.current = source;
          source.onended = () => {
            if (playingDust.current === source) playingDust.current = null;
          };
          source.start();
        } else effect(audio.current, cue);
      } catch {}
    },
    [lesson, muted, stopDust],
  );
  useEffect(() => {
    if (previous.current !== step) {
      previous.current = step;
      play("water");
    }
  }, [step, play]);
  function unlock(cue?: Exclude<Cue, "fairyDust">) {
    try {
      const ctx = (audio.current ??= new AudioContext());
      if (step === "reflect") {
        if (cue === "turn") stopDust();
        prepareDust(ctx);
      }
      if (ctx.state === "suspended")
        void ctx
          .resume()
          .then(() => {
            if (cue && ctx.state === "running") effect(ctx, cue);
          })
          .catch(() => {});
      else if (cue) effect(ctx, cue);
    } catch {}
  }
  return (
    <Context.Provider value={play}>
      <div
        className={s.passage}
        data-passage={step}
        data-greeting={lesson && Boolean(greeting)}
        data-reverse={reverse}
        onDragOverCapture={(event) => {
          if (lesson)
            over(
              (event.target as Element).closest<HTMLElement>(
                '[data-testid^="match-slot-"]:not(:disabled),[data-testid^="warmup-slot-"],[data-testid="drag-reply-answer"],[data-testid="lesson-build-tray"]',
              ),
            );
        }}
        onDragEndCapture={() => over(null)}
        onDropCapture={() => over(null)}
        onDragStartCapture={() => {
          if (!muted && lesson) unlock("turn");
        }}
        onClickCapture={(event) => {
          const button = (event.target as Element).closest("button");
          if (!button || button.disabled || button.hasAttribute("data-mute"))
            return;
          if (lesson) {
            if (!muted) unlock();
            return;
          }
          const select = button.hasAttribute("aria-pressed");
          if (select) signal((n) => n + 1);
          if (!muted)
            unlock(
              select
                ? "tap"
                : button.closest('[data-testid="route-chart"]')
                  ? "turn"
                  : undefined,
            );
        }}
      >
        <div
          className={s.bay}
          data-testid="island-route"
          style={{ "--travel": Math.min(1, progressRatio) } as CSSProperties}
        >
          <div className={s.sea} aria-hidden />
          <div className={s.toolbar}>
            {back && !building && !inLesson ? (
              <button type="button" aria-label="Back" disabled={!navReady} onClick={back}>
                <ArrowLeft size={20} />
              </button>
            ) : (
              <span />
            )}
            <div
              role="progressbar"
              aria-label={
                round
                  ? "Pairs matched"
                  : inLesson
                    ? "Lesson progress"
                    : "Onboarding progress"
              }
              aria-valuemin={inLesson ? 0 : 1}
              aria-valuemax={round?.total ?? (inLesson ? 100 : total)}
              aria-valuenow={round?.count ?? (inLesson ? percent : index)}
              aria-valuetext={
                round
                  ? round.count + " of " + round.total + " pairs matched"
                  : inLesson
                    ? percent + "%"
                    : "Step " + index + " of " + total
              }
              className={s.track}
            >
              <i
                style={{
                  width:
                    (round
                      ? 100 * progressRatio
                      : inLesson
                        ? percent
                        : (index / total) * 100) + "%",
                }}
              />
            </div>
            <span className={s.index}>
              {round
                ? round.count + " / " + round.total
                : inLesson
                  ? percent + "%"
                  : index + " of " + total}
            </span>
            <button
              type="button"
              data-mute
              aria-label={
                muted ? "Enable onboarding sounds" : "Mute onboarding sounds"
              }
              onClick={() => {
                const next = !muted;
                setMuted(next);
                try {
                  localStorage.setItem(preference, next ? "yes" : "no");
                } catch {}
                if (!next) unlock("tap");
                else if (audio.current)
                  void audio.current.suspend().catch(() => {});
              }}
            >
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
          </div>
          <div
            className={s.vessel}
            aria-hidden
            data-testid={building ? "island-catch" : undefined}
          >
            <div className={s.boat} key={building ? "catch" : "sailing"}>
              <Fishing openWater />
            </div>
            {splash > 0 && (
              <span key={splash} className={s.splash}>
                {[0, 1, 2, 3, 4].map((n) => (
                  <i key={n} />
                ))}
              </span>
            )}
          </div>
          {tag &&
            (planning ||
              step === "interests" ||
              step === "goal" ||
              step === "level") && (
              <span
                aria-hidden
                key={tag}
                className={s.tag}
                data-side={progressRatio > 0.48 ? "left" : "right"}
                data-goal={goal}
              >
                {planning ? <Clock3 size={15} /> : <Icon size={15} />}
                {tag}
              </span>
            )}
          {lesson && greeting && <div className={s.greeting} data-testid="lesson-greeting">
            <strong lang="zh-Hans">{greeting.hanzi}</strong>
            <span>{greeting.meaning}</span>
          </div>}
          <svg
            className={s.tide}
            viewBox="0 0 800 36"
            preserveAspectRatio="none"
            aria-hidden
          >
            <path
              d="M0 10Q100 32 210 11T420 10T625 11T830 9V40H0Z"
              fill="#fffcf6"
              opacity=".6"
            />
            <path
              d="M0 19Q90 3 212 18T423 17T636 17T840 17V40H0Z"
              fill="white"
            />
          </svg>
        </div>
        <RoundProgress.Provider value={reportRound}>
          <LessonProgress.Provider value={report}>
            <GreetingContext.Provider value={setGreeting}><div className={s.paper}>{children}</div></GreetingContext.Provider>
          </LessonProgress.Provider>
        </RoundProgress.Provider>
      </div>
    </Context.Provider>
  );
}
