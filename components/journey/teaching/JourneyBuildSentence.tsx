"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { isCorrectBuildAnswer } from "@/lib/lessons/buildAnswer";
import type { JourneyBuild } from "@/lib/journey/teaching/types";
import {
  JourneyButton,
  JourneyAudio,
  JourneyFeedback,
  JourneyTextButton,
} from "./JourneyLessonUI";
import { PhraseBoard } from "@/components/lessons/PhraseBoard";
import {
  LessonEffects,
  effect,
  type Cue,
} from "@/components/lessons/lessonEffects";
import { soundEffectsEnabled } from "@/lib/audio/soundPreferences";
import { playInteractionSound } from "@/lib/audio/interactionSounds";
import styles from "./JourneyActivities.module.css";

export default function JourneyBuildSentence({
  prompt,
  onEvidence,
  onComplete,
}: {
  prompt: JourneyBuild;
  onEvidence: (ids: string[]) => void;
  onComplete: () => void;
}) {
  const [order, setOrder] = useState<number[]>([]);
  const [status, setStatus] = useState<"editing" | "retry" | "correct">(
    "editing",
  );
  const [hint, setHint] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio.current?.close?.().catch(() => {});
      audio.current = null;
    },
    [],
  );
  const cue = useCallback((kind: Cue) => {
    if (!soundEffectsEnabled() || document.hidden || kind === "fairyDust")
      return;
    try {
      const ctx = (audio.current ??= new AudioContext());
      if (ctx.state === "running") effect(ctx, kind);
      else
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === "running" && soundEffectsEnabled())
              effect(ctx, kind);
          })
          .catch(() => {});
    } catch {} // A blocked audio context must not prevent a tile move.
  }, []);
  const locked = status === "correct";
  const ids = prompt.chunks.map((c) => c.id);
  const labels = prompt.order.map(
    (id) => prompt.chunks.find((c) => c.id === id)?.label,
  );
  const mismatch = order.findIndex(
    (n, i) => prompt.chunks[n].label !== labels[i],
  );
  const check = () => {
    if (locked) return onComplete();
    const answer = order.map((i) => ids[i]);
    if (!isCorrectBuildAnswer(prompt, answer)) {
      playInteractionSound("retry");
      setStatus("retry");
      return;
    }
    setStatus("correct");
    onEvidence(answer);
  };
  return (
    <section data-testid="journey-build">
      <LessonEffects.Provider value={cue}>
        <div
          data-testid="lesson-build"
          className="mx-auto max-w-[640px]"
          onDragStartCapture={() => cue("turn")}
        >
          <h2 className="mb-3 font-bold text-[#246b54]">Build the sentence</h2>
          <div className="mb-4 flex items-end gap-3">
            <svg
              data-testid="painted-guide"
              role="img"
              aria-label="Huahua"
              className="w-14 shrink-0 sm:w-20"
              viewBox="1190 713 346 310"
            >
              <image
                href="/onboarding/journey-island-v2.webp"
                width="1536"
                height="1024"
              />
            </svg>
            <p className="min-w-0 rounded-2xl rounded-bl-sm bg-[#edf7f1] px-4 py-3 text-base font-semibold text-[#244a34] sm:text-lg">
              {prompt.result.meaning || prompt.prompt}
            </p>
          </div>
          <p className="text-sm text-[#526b64]">
            Tap or drag to build your sentence. Drag to rearrange or tap to
            remove.
          </p>
          <PhraseBoard
            words={prompt.chunks}
            ids={ids}
            order={order}
            onChange={(next) => {
              setOrder(next);
              setStatus("editing");
            }}
            locked={locked}
            tools={
              order.length > 1 && !locked ? (
                <button
                  type="button"
                  onClick={() => {
                    setOrder([]);
                    setStatus("editing");
                    cue("turn");
                  }}
                >
                  Start again
                </button>
              ) : undefined
            }
            hintButton={
              <JourneyTextButton
                aria-expanded={hint}
                onClick={() => setHint((v) => !v)}
              >
                {hint ? "Hide hint" : "Show a hint"}
              </JourneyTextButton>
            }
          />
          {status === "retry" && (
            <JourneyFeedback correct={false}>
              Try moving <strong lang="zh-CN">{labels[mismatch]}</strong> to
              position {mismatch + 1}. You can drag it there without starting
              over.
            </JourneyFeedback>
          )}
          {hint && !locked && (
            <p className={styles.hint} lang="zh-CN">
              {labels.join(" → ")}
            </p>
          )}
          {locked && (
            <>
              <JourneyFeedback correct>
                That’s right!
                <span className="block text-xl" lang="zh-CN">
                  {prompt.result.hanzi}
                </span>
                <span className="block">{prompt.result.pinyin}</span>
                {prompt.result.meaning}
              </JourneyFeedback>
              <JourneyAudio text={prompt.result.hanzi} />
            </>
          )}
          <JourneyButton
            data-testid={
              locked ? "lesson-build-continue" : "lesson-build-check"
            }
            disabled={order.length !== prompt.order.length}
            onClick={check}
          >
            {locked ? "Continue" : "Check sentence"}
          </JourneyButton>
        </div>
      </LessonEffects.Provider>
    </section>
  );
}
