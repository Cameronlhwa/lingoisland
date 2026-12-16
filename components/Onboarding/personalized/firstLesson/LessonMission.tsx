"use client";
import { useState } from "react";
import { RotateCw, Check } from "lucide-react";
import type { AuthoredLesson } from "@/lib/onboarding/personalized/firstLesson/types";
import { useGreeting, usePassage } from "../Passage";
import styles from "./LessonMission.module.css";

export function LessonMission({
  lesson,
  known = [],
  notice,
  staged,
}: {
  lesson: AuthoredLesson;
  known?: readonly string[];
  notice?: string;
  staged: boolean;
}) {
  useGreeting(lesson.chat.huahua);
  const cue = usePassage();
  const [flipped, setFlipped] = useState<string[]>([]);
  const fresh = lesson.match.filter((w) => !known.includes(w.id));
  const pool = fresh.length ? fresh : lesson.match;
  const words = pool
    .filter((w) => w.hanzi.length <= 5 && w.label.length <= 28)
    .slice(0, 3);
  const mission = lesson.situation.split(/(?<=[.!?])\s+/)[0];
  return (
    <div className={styles.mission}>
      <p>{mission}</p>
      {words.length > 0 && (
        <>
          <p className={styles.prompt}>
            <RotateCw size={15} aria-hidden />
            Tap a word to see what it means
          </p>
          <div className={styles.deck}>
            {words.map((word, index) => {
              const open = flipped.includes(word.id);
              return (
                <button
                  type="button"
                  key={word.id}
                  aria-pressed={open}
                  data-testid="preview-word"
                  onClick={() => {
                    setFlipped(
                      open
                        ? flipped.filter((id) => id !== word.id)
                        : [...flipped, word.id],
                    );
                    cue?.(open ? "turn" : "tap");
                  }}
                >
                  <span className={styles.flip}>
                    <span className={styles.front} aria-hidden={open}>
                      <small>{word.pinyin}</small>
                      <strong
                        lang="zh-Hans"
                        style={{
                          fontSize:
                            word.hanzi.length > 3
                              ? "clamp(15px,4.3vw,21px)"
                              : undefined,
                        }}
                      >
                        {word.hanzi}
                      </strong>
                      <i aria-hidden>{String(index + 1).padStart(2, "0")}</i>
                    </span>
                    <span className={styles.back} aria-hidden={!open}>
                      <Check size={17} aria-hidden />
                      {word.label}
                      <small lang="zh-Hans">{word.hanzi}</small>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <p className={styles.budget} data-testid="lesson-learning-budget">
        {fresh.length
          ? fresh.length +
            " new " +
            (fresh.length === 1 ? "expression" : "expressions")
          : "Familiar words"}
        <span> · </span>
        {staged ? "2 patterns" : "1 pattern"}
        <span> · </span>1 chat
      </p>
      {notice && (
        <details className={styles.info}>
          <summary>About your level</summary>
          {notice}
        </details>
      )}
    </div>
  );
}
