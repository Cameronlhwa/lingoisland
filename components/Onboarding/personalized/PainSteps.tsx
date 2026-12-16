"use client";

import { useEffect, useRef, useState } from "react";
import { ONBOARDING_EVENTS } from "@/lib/onboarding/personalized/analytics";
import { isBeginnerPath } from "@/lib/onboarding/personalized/flow";
import { normalizeCustomText } from "@/lib/onboarding/personalized/goals";
import {
  CUSTOM_PAIN_KEY,
  CUSTOM_PAIN_MAX,
  EXPERIENCE_OPTIONS,
  HESITATION_OPTIONS,
  LEARNING_PAIN_OPTIONS,
  NO_PAIN_KEY,
  TIMING_OPTIONS,
  togglePick,
  usingPainOptionsFor,
  usingPainTitle,
  type HesitationKey,
  type LearningPainKey,
  type UsingPainKey,
} from "@/lib/onboarding/personalized/painPoints";
import { usePassage } from "./Passage";
import { Together } from "./Together";
import { SocialProofIntro } from "./SocialProofIntro";
import type { StepProps } from "./stepTypes";
import { CARD_BORDER, FieldError, NAVY, OptionCard, PrimaryButton, StepFrame, usePrefersReducedMotion } from "./ui";

const INPUT =
  "w-full min-h-[48px] rounded-xl border bg-white px-4 py-3 text-[15px] focus:outline-none focus-visible:ring-2";
const LIMIT_MESSAGE = "Pick your top two. Tap one to remove it first.";

export function ExperienceStep({ state, update, next, back, progress, track }: StepProps) {
  const selected = state.answers.experience.key;
  return (
    <StepFrame title="How long have you been learning Mandarin?" subtitle="Your best guess is fine." progress={progress} onBack={back}>
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5 sm:grid-cols-2">
        {EXPERIENCE_OPTIONS.map((option) => (
          <OptionCard
            key={option.key}
            testId={`experience-${option.key}`}
            selected={selected === option.key}
            onSelect={() => update({ experience: { key: option.key } })}
            title={option.label}
          />
        ))}
      </div>
      <PrimaryButton mobileSticky
        className="mt-8"
        disabled={!selected}
        data-testid="continue"
        onClick={() => {
          track(ONBOARDING_EVENTS.experienceSelected, { experience: selected });
          next();
        }}
      >
        Continue
      </PrimaryButton>
    </StepFrame>
  );
}

export function UsingPainStep({ state, update, next, back, progress }: StepProps) {
  const goal = state.answers.goal.primary;
  const { keys, timing, upcomingText } = state.answers.usingPain;
  const customText = state.answers.usingPain.customText ?? null;
  const [painText, setPainText] = useState(customText ?? "");
  const [error, setError] = useState<string | null>(null);
  const options = usingPainOptionsFor(goal);

  const toggle = (key: UsingPainKey) => {
    const picked = togglePick(keys, key, undefined, NO_PAIN_KEY);
    if (!picked) {
      setError(LIMIT_MESSAGE);
      return;
    }
    setError(null);
    update({ usingPain: { keys: picked, timing, upcomingText, customText } });
  };
  const wantsCustom = keys.includes(CUSTOM_PAIN_KEY);
  const customReady = !wantsCustom || Boolean(normalizeCustomText(painText, CUSTOM_PAIN_MAX));
  const ready = keys.length > 0 && customReady;
  const submit = () => {
    if (!ready) return;
    const custom = wantsCustom ? normalizeCustomText(painText, CUSTOM_PAIN_MAX) : null;
    next({ usingPain: { keys, timing, upcomingText: null, customText: custom } });
  };

  return (
    <StepFrame title={usingPainTitle(goal)} subtitle="Pick up to two." progress={progress} onBack={back}>
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5">
        {options.map((option) => (
          <OptionCard
            key={option.key}
            compact
            testId={`pain-${option.key}`}
            selected={keys.includes(option.key)}
            onSelect={() => toggle(option.key)}
            title={option.label}
          />
        ))}
      </div>
      {wantsCustom ? (
        <div className="mt-3">
          <label htmlFor="custom-pain-text" className="text-[15px] font-bold" style={{ color: NAVY }}>
            What happens? Tell us in a few words
          </label>
          <input
            id="custom-pain-text"
            data-testid="custom-pain-text"
            value={painText}
            maxLength={CUSTOM_PAIN_MAX}
            onChange={(event) => setPainText(event.target.value)}
            placeholder="For example, I understand emails but can't reply on calls"
            className={`${INPUT} mt-2`}
            style={{ borderColor: CARD_BORDER, color: NAVY }}
          />
        </div>
      ) : null}
      <FieldError message={error} />

      <PrimaryButton mobileSticky className="mt-8" disabled={!ready} onClick={submit} data-testid="continue">
        Continue
      </PrimaryButton>
    </StepFrame>
  );
}

export function TimingStep({state, update, next, back, progress, track}: StepProps) {
  const answer = state.answers.usingPain;
  return (
    <StepFrame title="When’s the next time you’ll need it?" progress={progress} onBack={back}>
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5">
        {TIMING_OPTIONS.map(option => (
          <OptionCard key={option.key} compact testId={`timing-${option.key}`}
            selected={answer.timing === option.key}
            onSelect={() => update({usingPain:{...answer,timing:option.key,upcomingText:null}})}
            title={option.label} />
        ))}
      </div>
      <PrimaryButton mobileSticky className="mt-8" disabled={!answer.timing} data-testid="continue" onClick={()=>{
        if(!answer.timing)return;
        track(ONBOARDING_EVENTS.usingPainSelected,{pains:answer.keys,timing:answer.timing,has_upcoming_text:false,has_custom_pain:Boolean(answer.customText)});
        next({usingPain:{...answer,upcomingText:null}});
      }}>Continue</PrimaryButton>
    </StepFrame>
  );
}

export function LearningPainStep({ state, update, next, back, progress, track }: StepProps) {
  const beginner = isBeginnerPath(state.answers);
  const { keys, hesitations } = state.answers.learningPain;
  const [error, setError] = useState<string | null>(null);

  const toggleLearning = (key: LearningPainKey) => {
    const picked = togglePick(keys, key);
    if (!picked) return setError(LIMIT_MESSAGE);
    setError(null);
    update({ learningPain: { keys: picked, hesitations } });
  };
  const toggleHesitation = (key: HesitationKey) => {
    const picked = togglePick(hesitations, key);
    if (!picked) return setError(LIMIT_MESSAGE);
    setError(null);
    update({ learningPain: { keys, hesitations: picked } });
  };

  const ready = beginner ? hesitations.length > 0 : keys.length > 0;
  const submit = () => {
    if (!ready) return;
    track(
      ONBOARDING_EVENTS.learningPainSelected,
      beginner ? { hesitations, path: "beginner" } : { learning_pains: keys, path: "learner" },
    );
    next();
  };

  return (
    <StepFrame
      title={beginner ? "What\u2019s held you back from starting?" : "What\u2019s been hardest about learning so far?"}
      subtitle={beginner ? "Pick up to two. Lots of people feel this way." : "Pick up to two."}
      progress={progress}
      onBack={back}
    >
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5">
        {beginner
          ? HESITATION_OPTIONS.map((option) => (
              <OptionCard
                key={option.key}
                compact
                testId={`hesitation-${option.key}`}
                selected={hesitations.includes(option.key)}
                onSelect={() => toggleHesitation(option.key)}
                title={option.label}
              />
            ))
          : LEARNING_PAIN_OPTIONS.map((option) => (
              <OptionCard
                key={option.key}
                compact
                testId={`learning-pain-${option.key}`}
                selected={keys.includes(option.key)}
                onSelect={() => toggleLearning(option.key)}
                title={option.label}
              />
            ))}
      </div>
      <FieldError message={error} />
      <PrimaryButton mobileSticky className="mt-8" disabled={!ready} onClick={submit} data-testid="continue">
        Continue
      </PrimaryButton>
    </StepFrame>
  );
}

export function ReviewsStep({ state, next, back, progress, track, fromChallenge }: StepProps & {fromChallenge?:boolean}) {
  const cue = usePassage();
  const reduced = usePrefersReducedMotion();
  const [intro, setIntro] = useState(() => Boolean(cue && fromChallenge && !window.matchMedia("(prefers-reduced-motion: reduce)").matches));
  const [leaving, setLeaving] = useState(false);
  const showingIntro = intro && !reduced;
  const viewedRef = useRef(false);

  useEffect(() => {
    if (!showingIntro) return;
    const timer = leaving ? window.setTimeout(() => setIntro(false), 550)
      : window.setTimeout(() => setLeaving(true), 3050);
    return () => window.clearTimeout(timer);
  }, [showingIntro, leaving]);

  useEffect(() => {
    if (showingIntro || viewedRef.current) return;
    viewedRef.current = true;
    if (leaving) document.getElementById("onboarding-step-title")?.focus({preventScroll:true});
    track(ONBOARDING_EVENTS.reviewsViewed, { path: isBeginnerPath(state.answers) ? "beginner" : "learner" });
  }, [showingIntro, leaving, state.answers, track]);

  return <>
    {showingIntro && <Together answers={state.answers} leaving={leaving} showReviews={()=>setLeaving(true)} />}
    {(!showingIntro || leaving) && <SocialProofIntro answers={state.answers} progress={progress} onBack={back} onContinue={() => next()} />}
  </>;
}
