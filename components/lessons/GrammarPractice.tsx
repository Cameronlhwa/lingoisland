"use client";
import { useState } from "react";
import type { Curriculum, CurriculumPractice } from "@/lib/lessons/curriculum";
import { grammarStepIndex, grammarSteps } from "@/lib/lessons/grammarSequence";
import { PrimaryButton, CARD_BORDER, GREEN, MUTED, SKY_PALE, FONT_DISPLAY, NAVY } from "@/components/Onboarding/personalized/ui";
import { BuildSentence, Feedback } from "@/components/Onboarding/personalized/firstLesson/LessonActivities";
import { ReadingPassage } from "@/components/Onboarding/personalized/firstLesson/ReadingPassage";
import { WritingExercise, type WritingContext } from "@/components/Onboarding/personalized/firstLesson/WritingExercise";
import { TeachingSlide } from "@/components/Onboarding/personalized/firstLesson/TeachingSlide";
import { VocabularyLesson } from "@/components/Onboarding/personalized/firstLesson/VocabularyLesson";
import { EMPTY_FIRST_LESSON, type FirstLessonProgress } from "@/lib/onboarding/personalized/firstLesson/types";
import { ConversationPrompt } from "@/components/Onboarding/personalized/firstLesson/ConversationPrompt";

function Question({ practice, onComplete, onMistake, onUnavailable, onAnswer }: {
  practice: Extract<CurriculumPractice, { kind: "choice" }>;
  onAnswer?: (answer: string) => void;
  onUnavailable: () => void;
  onComplete: () => void;
  onMistake: (id: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<"correct" | "retry" | null>(null);
  return <div data-testid="grammar-choice">
    <ConversationPrompt prompt={practice.prompt} selected={practice.choices.find(choice => choice.id === selected)} onUnavailable={onUnavailable}/>
    <div className="grid gap-3 sm:grid-cols-2">{practice.choices.map(p => <button key={p.id} type="button"
      aria-pressed={selected === p.id} disabled={result === "correct"} data-testid={`grammar-option-${p.id}`}
      onClick={() => { setSelected(p.id); setResult(null); }}
      className="min-h-24 min-w-0 rounded-2xl border-2 p-4 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{ borderColor: selected === p.id ? GREEN : CARD_BORDER, background: selected === p.id ? SKY_PALE : "white", outlineColor: GREEN }}>
      <span className="block break-words text-xl font-bold leading-relaxed sm:text-2xl" lang="zh-CN">{p.hanzi}</span>
      <span className="mt-2 block text-sm" style={{ color: MUTED }}>{p.pinyin}</span>
    </button>)}</div>
    {result && <Feedback correct={result === "correct"}>{result === "correct" ? practice.explanation : `Try again. ${practice.explanation}`}</Feedback>}
    <PrimaryButton mobileSticky className="mt-6" data-testid="grammar-check" disabled={!selected} onClick={() => {
      if (result === "correct") { onComplete(); return; }
      const correct = !practice.correct || selected === practice.correct;
      setResult(correct ? "correct" : "retry");
      if (correct && selected) onAnswer?.(selected);
      if (!correct) onMistake("grammar");
    }}>{result === "correct" ? "Continue" : "Check answer"}</PrimaryButton>
  </div>;
}

export function GrammarPractice({ ensureSession, curriculum, writingContext, onComplete, onMistake, onUnavailable, initialStepId, onProgress, knownWordIds = [], vocabularySteps = {}, onVocabularyProgress, responses = {}, onResponse, onEvidence }: {
  curriculum: Curriculum;
  ensureSession?:()=>Promise<boolean>;
  knownWordIds?: string[];
  vocabularySteps?: FirstLessonProgress["vocabularySteps"];
  onVocabularyProgress?: (stepId: string, value: {index: number; testing: boolean}) => void;
  onEvidence?: (stepId: string, answer: unknown) => void;
  writingContext:WritingContext;
  responses?: Record<string, string>;
  onResponse: (id: string, text: string) => void;
  initialStepId?: string;
  onProgress: (index: number, stepId: string) => void;
  onComplete: () => void;
  onMistake: (id: string) => void;
  onUnavailable: () => void;
}) {
  const steps = grammarSteps(curriculum);
  const index = grammarStepIndex(steps, initialStepId);
  const step = steps[index];
  const writingTask = step.kind !== "teach" && step.practice.kind === "writing" && Boolean(step.practice.task);
  const advance = () => index + 1 === steps.length ? onComplete() : onProgress(index + 1, steps[index + 1].id);
  return <div data-testid="grammar-practice" data-grammar-index={index} data-grammar-step={step.id} data-grammar-kind={step.kind} key={step.id}>
    {writingTask ? <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-[22px] font-bold leading-tight" style={{fontFamily:FONT_DISPLAY,color:NAVY}}>Your turn with Huahua</h2>
      <span className="shrink-0 text-xs font-semibold" style={{color:MUTED}}>{index + 1} of {steps.length}</span>
    </div> : <p className={`mb-3 text-center text-xs font-semibold ${step.kind === "teach" ? "hidden md:block" : ""}`} style={{ color: MUTED }}>
      {step.kind === "teach" ? "Learn" : step.kind === "check" ? "Quick check" : "Practice"} · {index + 1} of {steps.length}
    </p>}
    {step.kind !== "teach" && "reading" in step.practice && step.practice.reading && <ReadingPassage key={`${step.id}:reading`} reading={step.practice.reading} compact={step.practice.kind !== "reading"} onUnavailable={onUnavailable}/>}
    {step.kind === "teach" ? <>
      <TeachingSlide card={step.card} onUnavailable={onUnavailable} progressLabel={`Learn · ${index + 1} of ${steps.length}`}/>
      <PrimaryButton mobileSticky className="mt-5" data-testid="grammar-continue" onClick={advance}>Continue</PrimaryButton>
    </> : step.practice.kind === "vocabulary" ? <div data-testid="block-vocabulary">
      <VocabularyLesson key={step.id}
        words={step.practice.words.map(word=>({...word,label:word.meaning,visual:"word"}))}
        groups={[]} previouslyKnown={new Set()} completionLabel="Try a sentence"
        progress={{...EMPTY_FIRST_LESSON,vocabularyChecked:true,vocabularyKnownIds:knownWordIds,vocabularyIndex:vocabularySteps[step.id]?.index??0,vocabularyTesting:vocabularySteps[step.id]?.testing??false}}
        onSave={patch=>onVocabularyProgress?.(step.id,{index:patch.vocabularyIndex??vocabularySteps[step.id]?.index??0,testing:patch.vocabularyTesting??vocabularySteps[step.id]?.testing??false})}
        onComplete={advance} onMistake={onMistake} onUnavailable={onUnavailable}/>
    </div> : step.practice.kind === "reading" ? <PrimaryButton mobileSticky data-testid="reading-continue" onClick={advance}>Continue to the questions</PrimaryButton>
      : step.practice.kind === "writing" ? <WritingExercise ensureSession={ensureSession} key={step.id} practice={step.practice} context={writingContext} stepId={step.id} dragValue={responses[`${step.id}:drag`]??""} onDragChange={text=>onResponse(`${step.id}:drag`,text)} warmupValue={responses[`${step.id}:warmup`] ?? ""} onWarmupChange={text=>onResponse(`${step.id}:warmup`,text)} value={responses[step.id] ?? ""} onChange={text => onResponse(step.id,text)} onComplete={advance} onMistake={onMistake} onUnavailable={onUnavailable}/>
      : step.practice.kind === "build" ? <BuildSentence onAnswer={answer => onEvidence?.(step.id, answer)} key={step.id} prompt={step.practice.build} onComplete={advance} onMistake={onMistake} onUnavailable={onUnavailable}/>
      : <Question onAnswer={answer => onEvidence?.(step.id, answer)} key={step.id} practice={step.practice} onComplete={advance} onMistake={onMistake} onUnavailable={onUnavailable}/>}
  </div>;
}
