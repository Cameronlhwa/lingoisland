"use client";
import {RECEIPT_FLAG, MINI_LESSON_ONBOARDING_FLAG, SIMPLE_QUESTIONS_FLAG} from "@/lib/onboarding/personalized/experiment";
import {observeShown} from "./observeShown";
import {graphicsPreview} from "@/lib/testing/graphicsPreview";
import {Passage,usesPassage} from "./Passage";
import { LetterFlight, PlanArrival } from "./Letter";
import {IslandJourney} from "./IslandMotion";
import {useValidFlags,useStartingPointVariant} from "./OnboardingExperiment";
import type { FirstLevelVariant } from "@/lib/onboarding/personalized/experiment";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GOALS, normalizeCustomText } from "@/lib/onboarding/personalized/goals";
import { useAnalytics } from "@/lib/posthog/client";
import { fetchIsPro } from "@/hooks/useSubscription";
import { createClient } from "@/lib/supabase/browser";
import { ONBOARDING_EVENTS, trackOnboarding, type OnboardingEventName } from "@/lib/onboarding/personalized/analytics";
import {
  canVisit,
  initialState,
  isStepId,
  isStepComplete,
  lastCompletedStep,
  markAbandoned,
  markCompleted,
  markStarted,
  mergeStates,
  nextStep,
  previousStep,
  progressFor,
  provisionalLevel,
  resumeStep,
  stepsFor,
  updateAnswers,
  type OnboardingAnswers,
  type OnboardingState,
  type StepId,
} from "@/lib/onboarding/personalized/flow";
import {
  clearLocalState,
  fetchRemoteProgress,
  markActivationPending,
  readLocalState,
  resetRemoteProgress,
  saveRemoteProgress,
  sendAbandonBeacon,
  writeLocalState,
  type AccountKind,
} from "@/lib/onboarding/personalized/storage";
import { CalibrationStep } from "./CalibrationStep";
import { PronunciationStep } from "./PronunciationStep";
import { OnboardingExperiment, OnboardingPreview, useOnboardingVariant, useFirstLevelVariant, useDragReplyVariant } from "./OnboardingExperiment";
import {previewStorageKey} from "@/lib/testing/config";
import { PreviewPaywall } from "./PreviewPaywall";
import { OnboardingSuccessCelebrations } from "./firstLesson/CorrectCelebration";
import { FirstLessonStep } from "./FirstLessonStep";
import { PaywallStep, type FlowMode } from "./PaywallStep";
import { BuildingStep, CommitmentStep, ReflectStep } from "./PlanSteps";
import { currentInsight, insightKey, templateInsight } from "@/lib/onboarding/personalized/insight";
import { parseInsight } from "@/lib/onboarding/personalized/insightTypes";
import { ExperienceStep, LearningPainStep, ReviewsStep, TimingStep, UsingPainStep } from "./PainSteps";
import { AvailabilityStep, GoalStep, InterestsStep, LevelStep } from "./ProfileSteps";
import type { StepProps } from "./stepTypes";
import OnboardingLoading from "./OnboardingLoading";
import { LiveRegion, Shell } from "./ui";
import { VocabRecognitionStep } from "./VocabRecognitionStep";

const SAVE_DEBOUNCE_MS = 600;
const SAVE_RETRY_MIN_MS = 2_000;
const SAVE_RETRY_MAX_MS = 30_000;
const SAVE_MAX_RETRIES = 6;
/** Blocks a second tap from completing the next step when Continue sits in the same spot. */
const NAV_LOCK_MS = 450;

type Account = { kind: AccountKind; firstName: string | null };

type LocalReview={questions?:FirstLevelVariant;intro?:boolean;warmup?:boolean;speaking?:boolean;reply?:boolean;finish?:boolean;match?:boolean;step:StepId;arm:FirstLevelVariant};
export default function PersonalizedOnboardingFlow({ review, mode, preview = false, course = "control", firstLevel = "control", dragReply = "control" }: { mode: FlowMode; review?:LocalReview; preview?:boolean; course?:FirstLevelVariant; firstLevel?:FirstLevelVariant;dragReply?:FirstLevelVariant }) {
  return <>{preview ? <OnboardingPreview receipt={process.env.NODE_ENV === "development" && review?.step === "paywall" ? review.arm : undefined} questions={process.env.NODE_ENV === "development" ? review?.questions : undefined} course={course} firstLevel={firstLevel} dragReply={dragReply}><PersonalizedOnboardingContent mode={mode} preview review={process.env.NODE_ENV==="development"?review:undefined}/></OnboardingPreview> : <OnboardingExperiment><PersonalizedOnboardingContent mode={mode}/></OnboardingExperiment>}</>;
}
function PersonalizedOnboardingContent({ mode, preview = false, review }: { mode: FlowMode; preview?:boolean;review?:LocalReview }) {
  const variant = useOnboardingVariant();
  const validFlags=useValidFlags();
  const assignedShort=useStartingPointVariant();
  const assignedFirstLevel = useFirstLevelVariant();
  const assignedDragReply = useDragReplyVariant();
  const previewKey = previewStorageKey(assignedFirstLevel,assignedDragReply,assignedShort);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { captureEvent, identify, posthog } = useAnalytics();

  const [state, setState] = useState<OnboardingState | null>(null);
  const [step, setStep] = useState<StepId>("goal");
  const [account, setAccount] = useState<Account>({ kind: "guest", firstName: null });
  const [announcement, setAnnouncement] = useState("");
  const [navReady, setNavReady] = useState(true);

  const stateRef = useRef<OnboardingState | null>(null);
  const stepRef = useRef<StepId>("goal");
  const fromChallenge = useRef(false);
  const [flight, setFlight] = useState<DOMRect | null>(null);
  const land = useCallback(() => setFlight(null), []);
  const accountRef = useRef<Account>(account);
  const saveTimerRef = useRef<number | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const retryCountRef = useRef(0);
  const unmountedRef = useRef(false);
  const recordedAttemptsRef = useRef<Set<string>>(new Set());
  const initRef = useRef(false);
  const navLockUntilRef = useRef(0);

  accountRef.current = account;

  useEffect(() => {
    if (navReady) return;
    const remaining = Math.max(0, navLockUntilRef.current - Date.now());
    const timer = window.setTimeout(() => {
      if (!unmountedRef.current) setNavReady(true);
    }, remaining || NAV_LOCK_MS);
    return () => window.clearTimeout(timer);
  }, [navReady, step]);

  const track = useCallback(
    (event: OnboardingEventName, properties?: Record<string, unknown>) => {
      if (preview) return;
      const answers = stateRef.current?.answers;
      const firstLevel = answers?.firstLevelVariant ?? assignedFirstLevel;
      const dragReply = answers?.dragReplyVariant ?? assignedDragReply;
      trackOnboarding(captureEvent, event, {
        step: stepRef.current,
        applicable_steps: answers ? stepsFor(answers) : undefined,
        ...properties,
        // Describes the actual UI, including fallback. Only an assignment gets a flag tag.
        onboarding_variant:variant,
        ...(stepRef.current === "paywall" && validFlags.receipt ? {[`$feature/${RECEIPT_FLAG}`]: validFlags.receipt} : {}),
        ...(validFlags.questions ? {[`$feature/${SIMPLE_QUESTIONS_FLAG}`]: validFlags.questions} : {}),
        ...(validFlags.mini===variant?{"$feature/mini-lesson-onboarding":variant}:{}),
        ...(answers?.firstLesson.startingPointVariant ? {
          starting_point_variant: answers.firstLesson.startingPointVariant,
          "$feature/onboarding-skip-starting-point": answers.firstLesson.startingPointVariant,
        } : {}),
        ...(validFlags.first===firstLevel?{first_level_variant:firstLevel,"$feature/first-level-test":firstLevel}:{}),
        ...(validFlags.drag===dragReply?{drag_reply_variant:dragReply,"$feature/drag-and-drop-for-higher-levels":dragReply}:{}),
      });
    },
    [captureEvent, variant, preview, assignedFirstLevel, assignedDragReply,validFlags],
  );

  const commit = useCallback((next: OnboardingState) => {
    if (preview && unmountedRef.current) return;
    next = {...next,answers:{...next.answers,onboardingVariant:variant,dragReplyVariant:next.answers.dragReplyVariant??assignedDragReply,firstLevelVariant:next.answers.firstLevelVariant??assignedFirstLevel}};
    stateRef.current = next;
    setState(next);
    if(!review)writeLocalState(next, preview ? previewKey : undefined);
  }, [variant, review, preview, assignedFirstLevel, assignedDragReply, previewKey]);

  // ---------------------------------------------------------------------------
  // Server sync: debounced, one request at a time, merges on revision conflicts.
  // ---------------------------------------------------------------------------

  /** Resolves false when the server could not be reached or failed, so the caller retries. */
  const saveOnce = useCallback(async (): Promise<boolean> => {
    if (preview) return true;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const current = stateRef.current;
      if (!current) return true;
      const attemptId = current.answers.calibration.attemptId;
      const recordAssessment = Boolean(current.answers.calibration.placement && attemptId && !recordedAttemptsRef.current.has(attemptId));
      const outcome = await saveRemoteProgress(current, stepRef.current, { recordAssessment });
      const latest = stateRef.current ?? current;
      if (outcome.status === "saved") {
        if (recordAssessment && attemptId) recordedAttemptsRef.current.add(attemptId);
        commit({ ...latest, revision: outcome.state.revision });
        return true;
      }
      if (outcome.status === "error") return false;
      if (!outcome.state) return true;
      const merged = mergeStates(latest, outcome.state);
      if (!merged) return true;
      commit(merged);
    }
    return true;
  }, [commit, preview]);

  /** Saves the latest state now. Calls are queued so each caller awaits a save that includes its changes. */
  const saveNow = useCallback(
    (force = false): Promise<void> => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (!force && accountRef.current.kind === "guest") return Promise.resolve();
      const task = queueRef.current.then(saveOnce).then((saved) => {
        if (saved) {
          retryCountRef.current = 0;
          return;
        }
        // Answers stay in local storage meanwhile, and every save sends the whole
        // state, so the next change also catches up after retries stop.
        if (saveTimerRef.current || unmountedRef.current || retryCountRef.current >= SAVE_MAX_RETRIES) return;
        const delay = Math.min(SAVE_RETRY_MIN_MS * 2 ** retryCountRef.current, SAVE_RETRY_MAX_MS);
        retryCountRef.current += 1;
        saveTimerRef.current = window.setTimeout(() => void saveNowRef.current(force), delay);
      });
      queueRef.current = task.catch(() => undefined);
      return task.catch(() => undefined);
    },
    [saveOnce],
  );
  const saveNowRef = useRef(saveNow);
  saveNowRef.current = saveNow;

  const scheduleSave = useCallback(() => {
    if (accountRef.current.kind === "guest") return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => void saveNow(), SAVE_DEBOUNCE_MS);
  }, [saveNow]);

  const apply = useCallback(
    (next: OnboardingState) => {
      commit(next);
      scheduleSave();
    },
    [commit, scheduleSave],
  );

  // ---------------------------------------------------------------------------
  // Load and resume
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    if(review){
      const example=graphicsPreview(review.step,review.match,review.finish || review.reply,review.speaking,review.warmup,review.intro);
      if(review.reply) example.answers.firstLesson.followUpReplyId = null;
      stepRef.current=review.step;
      setStep(review.step);
      commit(markStarted(example,review.step,new Date()));
      return;
    }
    void (async () => {
      const restarting = !preview && searchParams.get("restart") === "1";
      if (restarting) {
        clearLocalState();
        await resetRemoteProgress().catch(() => ({ status: "error" as const }));
        router.replace("/onboarding/journey");
      }
      const local = restarting ? null : readLocalState(preview ? previewKey : undefined);
      const remote = preview ? null : await fetchRemoteProgress().catch(() => null);
      const nextAccount: Account = remote?.account ?? { kind: "guest", firstName: null };
      if (remote?.activatedAt && await fetchIsPro()) {
        router.replace("/app");
        return;
      }
      const existing = mergeStates(local, remote?.state ?? null) ?? initialState(new Date(), variant);
      let merged: OnboardingState = {...existing,answers:{...existing.answers,onboardingVariant:variant,dragReplyVariant:preview?assignedDragReply:(existing.answers.dragReplyVariant??(existing.answers.firstLesson.lessonId?"control":assignedDragReply)),firstLevelVariant:preview?assignedFirstLevel:(existing.answers.firstLevelVariant??(existing.answers.firstLesson.lessonId?"control":assignedFirstLevel))}};
      // An explicit homepage chat handoff seeds the same interests used by the
      // assessment and plan, while preserving progress and the learner’s level.
      if (!preview && !restarting && searchParams.get("source") === "topic-chat") {
        const topic = normalizeCustomText(searchParams.get("topic") ?? "", 160);
        const goal = GOALS.find((option) => option.key === searchParams.get("goal"));
        if (topic) {
          merged = updateAnswers(merged, {
            interests: { keys: merged.answers.interests.keys.filter((key) => key !== "let_us_decide"), custom: topic },
            ...(goal && !merged.answers.goal.primary ? { goal: { ...merged.answers.goal, primary: goal.key } } : {}),
          }, new Date());
        }
        // The draft is persisted below; remove free text from the address bar.
        router.replace("/onboarding/journey");
      }
      const requested = preview ? null : searchParams.get("resume");
      const resume = isStepId(requested) && canVisit(requested, merged, preview) ? requested : resumeStep(merged, preview);
      const fresh = Object.keys(merged.events).length === 0;

      accountRef.current = nextAccount;
      setAccount(nextAccount);
      stepRef.current = resume;
      setStep(resume);
      commit(markStarted(merged, resume, new Date()));
      if (fresh) track(ONBOARDING_EVENTS.started, { mode });
      if (nextAccount.kind !== "guest") scheduleSave();
    })();
  }, [commit, mode, router, scheduleSave, searchParams, track, preview, assignedFirstLevel, assignedDragReply, previewKey, variant]);

  const dragExposure = useRef(false);
  useEffect(()=>{
    if(preview || !state || step!=="first_lesson" || dragExposure.current || !validFlags.drag || validFlags.drag!==state.answers.dragReplyVariant || state.answers.firstLesson.startingPointVariant==="test" || (!state.answers.firstLesson.startingPointVariant && assignedShort==="test"))return;
    const arm=validFlags.drag;
    const selector=arm==="test"?'[data-testid="drag-reply"]':'[data-testid="writing-exercise"]';
    return observeShown(document.querySelector(selector),()=>{
      dragExposure.current=true;
      captureEvent("$feature_flag_called", {"$feature_flag":"drag-and-drop-for-higher-levels", "$feature_flag_response":arm});
    });
  },[preview,state,step,captureEvent,validFlags.drag,assignedShort]);
  const loaded = state !== null;
  // Only learners who see the opening question enter this experiment.
  const questionsExposed = useRef(false);
  useEffect(() => {
    const questions = validFlags.questions;
    if (preview || !loaded || step !== "goal" || !questions || questionsExposed.current) return;
    return observeShown(document.querySelector('[data-testid="goal-work"]'), () => {
      if (questionsExposed.current) return;
      questionsExposed.current = true;
      captureEvent("$experiment_exposure", {
        "$feature_flag": SIMPLE_QUESTIONS_FLAG,
        "$feature_flag_response": questions,
      });
    });
  }, [preview, loaded, step, validFlags.questions, captureEvent]);

  const miniExposure=useRef(false);
  useEffect(()=>{
    if(preview || !loaded || miniExposure.current || !posthog || validFlags.mini!==variant)return;
    return observeShown(document.querySelector('[data-testid="onboarding-step"]'),()=>{
      // Never report a replacement arm from a later SDK refresh.
      if(posthog.getFeatureFlag(MINI_LESSON_ONBOARDING_FLAG,{send_event:false})!==variant)return;
      miniExposure.current=true;
      posthog.getFeatureFlag(MINI_LESSON_ONBOARDING_FLAG);
    });
  },[posthog,preview,loaded,step,validFlags.mini,variant]);
  const firstLevelExposure = useRef(false);
  useEffect(() => {
    if (preview || !state || !validFlags.first || validFlags.first!==state.answers.firstLevelVariant || firstLevelExposure.current || !["vocab_basic", "first_lesson"].includes(step)) return;
    const arm=validFlags.first;
    return observeShown(document.querySelector('[data-testid="onboarding-step"]'),()=>{
      firstLevelExposure.current = true;
      track(ONBOARDING_EVENTS.firstLevelAssigned);
      captureEvent("$feature_flag_called", {"$feature_flag":"first-level-test", "$feature_flag_response":arm});
    });
  }, [preview, state, step, captureEvent, track,validFlags.first]);
  const lastViewedStep = useRef<StepId | null>(null);
  useEffect(() => {
    if (!loaded || lastViewedStep.current === step) return;
    lastViewedStep.current = step;
    const applicable = stateRef.current ? stepsFor(stateRef.current.answers, preview) : [];
    track(ONBOARDING_EVENTS.stepViewed, { step, step_index: applicable.indexOf(step), step_count: applicable.length });
    window.scrollTo({ top: 0 });
  }, [loaded, step, track]);

  // Abandonment: one beacon and one analytics event when the page is hidden mid-flow.
  useEffect(() => {
    // A preview iframe closing during reset must not restore the previous run.
    if (preview) return;
    const onHide = () => {
      const current = stateRef.current;
      const currentStep = stepRef.current;
      if (!current || currentStep === "paywall" || current.answers.commitment.committedAt) return;
      const last = lastCompletedStep(current);
      track(ONBOARDING_EVENTS.abandoned, { step: currentStep, last_completed_step: last });
      commit(markAbandoned(current, currentStep, new Date()));
      if (accountRef.current.kind !== "guest") sendAbandonBeacon(currentStep, last);
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [commit, track, preview]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  const goTo = useCallback(
    (target: StepId, from: OnboardingState) => {
      fromChallenge.current = stepRef.current === "learning_pain" && target === "reviews";
      stepRef.current = target;
      // Lock immediately so a second tap can't complete the newly mounted step.
      navLockUntilRef.current = Date.now() + NAV_LOCK_MS;
      setNavReady(false);
      setStep(target);
      setAnnouncement("");
      apply(markStarted(from, target, new Date()));
    },
    [apply],
  );

  const update = useCallback(
    (patch: Partial<OnboardingAnswers>) => {
      const current = stateRef.current;
      if (current) apply(updateAnswers(current, patch, new Date()));
    },
    [apply],
  );

  const advance = useCallback(
    (patch?: Partial<OnboardingAnswers>) => {
      if (Date.now() < navLockUntilRef.current) return;
      const current = stateRef.current;
      if (!current) return;
      const now = new Date();
      const from = stepRef.current;
      const updated = markCompleted(patch ? updateAnswers(current, patch, now) : current, from, now);
      // Skip steps that are already answered (for example after "Change something"
      // on the reflection), so editing one answer doesn't mean re-walking the flow.
      const steps = stepsFor(updated.answers, preview);
      const ahead = steps.slice(steps.indexOf(from) + 1);
      const target = from === "using_pain" ? "timing" : ahead.find((candidate) => !isStepComplete(candidate, updated)) ?? nextStep(from, updated.answers, preview) ?? "paywall";
      track(ONBOARDING_EVENTS.stepCompleted, { step: from });
      goTo(target, updated);
    },
    [goTo, preview, track],
  );

  const back = useCallback(() => {
    if (Date.now() < navLockUntilRef.current) return;
    const current = stateRef.current;
    if (!current) return;
    const target = previousStep(stepRef.current, current.answers, preview);
    if (target) goTo(target, current);
  }, [goTo, preview]);

  const ensureSession = useCallback(async () => {
    if (preview) {
      try {
        const {auth}=createClient();
        const {data:{user}}=await auth.getUser();
        if(user)return true;
        const {data,error}=await auth.signInAnonymously();
        return !error && !!data.session;
      } catch { return false; }
    }
    if (accountRef.current.kind !== "guest") return true;
    try {
      const { error } = await createClient().auth.signInAnonymously();
      if (error) return false;
      const nextAccount: Account = { kind: "anonymous", firstName: null };
      accountRef.current = nextAccount;
      setAccount(nextAccount);
      scheduleSave();
      return true;
    } catch {
      return false;
    }
  }, [scheduleSave, preview]);

  /**
   * Writes the "Did we get this right?" playback while the building animation
   * plays. Falls back to the template on any failure; never throws.
   */
  const writeInsight = useCallback(async () => {
    const current = stateRef.current;
    if (review || !current || currentInsight(current.answers)) return;
    const key = insightKey(current.answers);
    let insight = null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const response = await fetch("/api/onboarding/insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: current.answers }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      const data = (await response.json().catch(() => null)) as { insight?: unknown } | null;
      const parsed = parseInsight(data?.insight);
      if (parsed && parsed.key === key) insight = parsed;
    } catch {
      // Timeout or network error: the template below stands in.
    }
    const latest = stateRef.current;
    if (!latest || insightKey(latest.answers) !== key) return;
    const final = insight ?? templateInsight(latest.answers);
    track(ONBOARDING_EVENTS.insightGenerated, { insight_source: final.source });
    update({ insight: final });
  }, [track, update]);

  const buildPlan = useCallback(async () => {
    await Promise.all([saveNow(), writeInsight()]);
    await saveNow();
    const current = stateRef.current;
    track(ONBOARDING_EVENTS.planGenerated, {
      provisional_level: current ? provisionalLevel(current.answers) : null,
      minutes: current?.answers.availability.minutes ?? null,
      days: current?.answers.availability.days ?? null,
    });
  }, [saveNow, track, writeInsight]);

  const announce = useCallback((message: string) => setAnnouncement(message), []);

  const jumpTo = useCallback(
    (target: StepId) => {
      const current = stateRef.current;
      if (current && canVisit(target, current, preview)) goTo(target, current);
    },
    [goTo, preview],
  );

  if (!state) return <OnboardingLoading />;

  // Keep the very same flight mounted while the screen underneath changes.
  const sendOff = flight && <LetterFlight key="flight" origin={flight} name={state.answers.commitment.name} onFinish={land} />;

  if (step === "paywall") {
    return (
      <>
      <PlanArrival fromLetter={Boolean(flight)}>
      {preview ? <PreviewPaywall state={state}/> : <PaywallStep
        state={state}
        track={track}
        mode={mode}
        onBeforeCheckout={async () => {
          markActivationPending();
          await saveNow(true);
          // The Stripe webhook records checkout_completed under the user's id.
          // Link this browser (which saw the experiment flags) to that id first,
          // so experiments can count the purchase. Never blocks checkout.
          try {
            const { data } = await createClient().auth.getUser();
            if (data.user && !data.user.is_anonymous) identify(data.user.id);
          } catch {
            // Analytics only.
          }
        }}
        onClose={() => {
          void saveNow().finally(() => router.push("/"));
        }}
        onNotNow={() => {
          void saveNow().finally(() => router.push("/"));
        }}
      />}
      </PlanArrival>
      {sendOff}
      </>
    );
  }

  const props: StepProps = {
    state,
    update,
    next: advance,
    back: previousStep(step, state.answers, preview) ? back : null,
    progress: progressFor(step, state.answers, preview),
    track,
    announce,
    jumpTo,
  };

  const wide = step === "reflect" ? "xl" : step === "commitment" || step === "reviews" || (step === "first_lesson" && ["frame","chat","discussion"].includes(state.answers.firstLesson.phase));

  // Only the development comparison can render the archived layout.
  const animated = review?.arm !== "control";
  const passage = animated && usesPassage(step);
  const content=(
      <div
        key={step}
        data-onboarding-variant={variant}
        data-step={step}
        data-testid="onboarding-step"
        data-nav-ready={navReady ? "true" : "false"}
        style={navReady ? undefined : { pointerEvents: "none" }}
      >
        {step === "goal" ? <GoalStep {...props} /> : null}
        {step === "interests" ? <InterestsStep {...props} /> : null}
        {step === "level" ? <LevelStep {...props} /> : null}
        {step === "vocab_basic" ? <VocabRecognitionStep {...props} band="basic" /> : null}
        {step === "vocab_advanced" ? <VocabRecognitionStep {...props} band="advanced" /> : null}
        {step === "experience" ? <ExperienceStep {...props} /> : null}
        {step === "using_pain" ? <UsingPainStep {...props} /> : null}
        {step === "timing" ? <TimingStep {...props} /> : null}
        {step === "learning_pain" ? <LearningPainStep {...props} /> : null}
        {step === "reviews" ? <ReviewsStep {...props} fromChallenge={fromChallenge.current} /> : null}
        {step === "calibration" ? <CalibrationStep {...props} /> : null}
        {step === "pronunciation" ? <PronunciationStep {...props} ensureSession={ensureSession} /> : null}
        {step === "availability" ? <AvailabilityStep {...props} /> : null}
        {step === "building" ? <BuildingStep {...props} serverWork={buildPlan} /> : null}
        {step === "reflect" ? <ReflectStep {...props} /> : null}
        {step === "first_lesson" ? <FirstLessonStep {...props} ensureSession={ensureSession} /> : null}
        {step === "commitment" ? (
          <CommitmentStep
            {...props}
            onSeal={setFlight}
            defaultName={account.firstName}
            next={(patch) => {
              advance(patch);
              void saveNow();
            }}
          />
        ) : null}
      </div>
  );
  return (
    <>
    <Shell wide={wide} passage={passage}>
      <IslandJourney active={animated} goal={state.answers.goal.primary} variant={review?.arm} step={step}>
      <OnboardingSuccessCelebrations/>
      <LiveRegion message={announcement} />
      {passage?<Passage step={step} navReady={navReady} answers={state.answers} progress={props.progress} back={flight ? null : props.back}>{content}</Passage>:content}
      </IslandJourney>
    </Shell>
    {sendOff}
    </>
  );
}
