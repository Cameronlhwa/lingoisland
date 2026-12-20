"use client";

import { useSimpleQuestions } from "./OnboardingExperiment";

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

const shortAnswers: Partial<Record<string, string>> = {
  not_started: "I haven’t started",
  as_a_kid: "As a child",
  want_to_improve: "I just want to improve",
  cant_keep_going: "I get stuck after hello",
  stay_quiet: "I stay quiet",
  rely_on_translator: "I need a translator",
  missing_opportunities: "I miss work opportunities",
  lost_in_class: "I get lost in class",
  hard_to_connect: "I struggle to talk to classmates",
  exam_pressure: "I have an exam or deadline",
  understand_cant_reply: "I understand but can’t reply",
  family_switches: "My family switches to English",
  limited_with_elders: "I struggle to talk to older relatives",
  feel_disconnected: "I feel far from my roots",
  point_and_gesture: "I point or use English",
  cant_talk_locals: "I can’t chat with locals",
  worried_get_around: "Getting around worries me",
  cant_follow_shows: "I need subtitles",
  ongoing: "Every week",
  no_date: "No set date",
  not_relevant: "Lessons don’t fit my needs",
  freeze_speaking: "I freeze when speaking",
  no_practice: "No one to practice with",
  seems_too_hard: "Mandarin seems too hard",
  dont_know_where_start: "I don’t know where to start",
  apps_felt_like_games: "Apps felt like games",
};

export function ExperienceStep({ state, update, next, back, progress, track }: StepProps) {
  const simple = useSimpleQuestions();
  const selected = state.answers.experience.key;
  function submit(choice: NonNullable<typeof selected>) {
    track(ONBOARDING_EVENTS.experienceSelected, { experience: choice });
    next(simple ? { experience: { key: choice } } : undefined);
  }
  return (
    <StepFrame title={simple ? "How long have you studied Mandarin?" : "How long have you been learning Mandarin?"} subtitle={simple ? undefined : "Your best guess is fine."} progress={progress} onBack={back}>
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5 sm:grid-cols-2">
        {EXPERIENCE_OPTIONS.map((option) => (
          <OptionCard
            key={option.key}
            testId={`experience-${option.key}`}
            selected={selected === option.key}
            onSelect={() => simple ? submit(option.key) : update({ experience: { key: option.key } })}
            title={simple ? shortAnswers[option.key] ?? option.label : option.label}
          />
        ))}
      </div>
      {!simple && (
        <PrimaryButton mobileSticky className="mt-8" disabled={!selected} data-testid="continue"
          onClick={() => { if (selected) submit(selected); }}
        >
          Continue
        </PrimaryButton>
      )}
    </StepFrame>
  );
}

export function UsingPainStep({ state, update, next, back, progress }: StepProps) {
  const simple = useSimpleQuestions();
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
    <StepFrame title={simple ? "What happens when you use Mandarin?" : usingPainTitle(goal)} subtitle="Pick up to two." progress={progress} onBack={back}>
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5">
        {options.map((option) => (
          <OptionCard
            key={option.key}
            compact
            testId={`pain-${option.key}`}
            selected={keys.includes(option.key)}
            onSelect={() => toggle(option.key)}
            title={simple ? shortAnswers[option.key] ?? option.label : option.label}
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
  const simple = useSimpleQuestions();
  const answer = state.answers.usingPain;
  function submit(choice: NonNullable<typeof answer.timing>) {
    track(ONBOARDING_EVENTS.usingPainSelected, { pains: answer.keys, timing: choice, has_upcoming_text: false, has_custom_pain: Boolean(answer.customText) });
    next({ usingPain: { ...answer, timing: choice, upcomingText: null } });
  }
  return (
    <StepFrame title={simple ? "When will you need Mandarin?" : "When’s the next time you’ll need it?"} progress={progress} onBack={back}>
      <div role="group" aria-labelledby="onboarding-step-title" className="grid gap-2.5">
        {TIMING_OPTIONS.map(option => (
          <OptionCard key={option.key} compact testId={`timing-${option.key}`}
            selected={answer.timing === option.key}
            onSelect={() => simple ? submit(option.key) : update({usingPain:{...answer,timing:option.key,upcomingText:null}})}
            title={simple ? shortAnswers[option.key] ?? option.label : option.label} />
        ))}
      </div>
      {!simple && (
        <PrimaryButton mobileSticky className="mt-8" disabled={!answer.timing} data-testid="continue"
          onClick={() => { if (answer.timing) submit(answer.timing); }}
        >
          Continue
        </PrimaryButton>
      )}
    </StepFrame>
  );
}

export function LearningPainStep({ state, update, next, back, progress, track }: StepProps) {
  const simple = useSimpleQuestions();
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
      title={simple ? (beginner ? "What’s stopping you?" : "What’s hardest to learn?") : beginner ? "What\u2019s held you back from starting?" : "What\u2019s been hardest about learning so far?"}
      subtitle={simple ? (beginner ? "What’s stopping you?" : "What’s hardest to learn?") : beginner ? "Pick up to two. Lots of people feel this way." : "Pick up to two."}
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
                title={simple ? shortAnswers[option.key] ?? option.label : option.label}
              />
            ))
          : LEARNING_PAIN_OPTIONS.map((option) => (
              <OptionCard
                key={option.key}
                compact
                testId={`learning-pain-${option.key}`}
                selected={keys.includes(option.key)}
                onSelect={() => toggleLearning(option.key)}
                title={simple ? shortAnswers[option.key] ?? option.label : option.label}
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
