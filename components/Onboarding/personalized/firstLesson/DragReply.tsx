"use client";
import { PhraseBoard } from "@/components/lessons/PhraseBoard";
import { usePassage } from "@/components/lessons/lessonEffects";
import tileStyles from "./SentenceTiles.module.css";
import { useState, type ReactNode } from "react";
import { pinyin } from "pinyin-pro";
import type { WritingPractice } from "@/lib/lessons/curriculum";
import { MUTED, PrimaryButton, TextButton } from "../ui";
import { Feedback } from "./LessonActivities";
import { useLessonSpeech } from "./lessonSpeech";
import {
  dragReplyChunks,
  dragReplyPlans,
  dragReplyDraft,
  acceptedDragReply,
} from "@/lib/onboarding/personalized/firstLesson/dragReply";

export function DragReply({
  practice,
  value,
  onChange,
  onComplete,
  onMistake,
  onUnavailable,
  children,
}: {
  practice: WritingPractice;
  value: string;
  onChange: (value: string) => void;
  onComplete: () => void;
  onMistake: () => void;
  onUnavailable: () => void;
  children: ReactNode;
}) {
  const cue = usePassage();
  const say = useLessonSpeech();
  const plans = dragReplyPlans(practice),
    draft = dragReplyDraft(practice, value),
    planIndex = draft.planIndex;
  const chunks = dragReplyChunks(practice, planIndex),
    selected = draft.order;
  const [status, setStatus] = useState<"editing" | "retry" | "correct">(
      "editing",
    ),
    [hint, setHint] = useState(false);
  const save = (order: number[]) => {
    if (status === "correct") return;
    setStatus("editing");
    onChange(
      JSON.stringify({
        version: 3,
        planIndex,
        signature: JSON.stringify(chunks),
        order,
      }),
    );
  };
  const check = () => {
    if (status === "correct") {
      onComplete();
      return;
    }
    const phrase = acceptedDragReply(practice, selected, planIndex);
    if (phrase) {
      cue?.("win");
      setStatus("correct");
      say(phrase.hanzi, onUnavailable);
    } else {
      setStatus("retry");
      onMistake();
    }
  };
  return (
    <section className={tileStyles.workbench} data-testid="drag-reply">
      {children}
      {plans.length > 1 && (
        <TextButton
          disabled={status === "correct"}
          onClick={() => {
            setStatus("editing");
            const next = (planIndex + 1) % plans.length;
            onChange(
              JSON.stringify({
                version: 3,
                planIndex: next,
                signature: JSON.stringify(plans[next].chunks),
                order: [],
              }),
            );
          }}
        >
          Swap the two ideas
        </TextButton>
      )}
      <p className="mb-3 text-sm" style={{ color: MUTED }}>
        Build a reply by dragging the phrases into order, or tapping them. Tap a
        phrase in your reply to remove it.
      </p>
      <PhraseBoard
        words={chunks.map((label) => ({ label, pinyin: pinyin(label) }))}
        order={selected}
        onChange={save}
        locked={status === "correct"}
      />
      {status !== "editing" && (
        <Feedback correct={status === "correct"}>
          {status === "correct"
            ? "That’s a complete reply!"
            : "Not quite. Check the sentence order and try again."}
        </Feedback>
      )}
      <TextButton
        className="mt-2"
        onClick={() => setHint((v) => !v)}
        aria-expanded={hint}
      >
        {hint ? "Hide hint" : "Show hint"}
      </TextButton>
      {hint && (
        <p className="mt-2 text-sm" style={{ color: MUTED }}>
          {practice.hint}
        </p>
      )}
      <PrimaryButton
        data-testid="drag-reply-check"
        className="mt-3"
        disabled={selected.length !== chunks.length}
        onClick={check}
      >
        {status === "correct" ? "Continue" : "Check my answer"}
      </PrimaryButton>
    </section>
  );
}
