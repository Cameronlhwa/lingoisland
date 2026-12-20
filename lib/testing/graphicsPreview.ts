import { miniCoursePreview } from "./miniCoursePreview";
import {
  initialState,
  stepsFor,
  type StepId,
} from "@/lib/onboarding/personalized/flow";
import {
  beginPlacement,
  recordWordCheck,
} from "@/lib/onboarding/personalized/firstLesson/coursePlacement";
import { makeBudgetCourse } from "@/lib/onboarding/personalized/firstLesson/budgetCourseContent";
import { grammarSteps } from "@/lib/onboarding/personalized/firstLesson/grammarSequence";
export function graphicsPreview(
  step: StepId,
  match = false,
  finish = false,
  speaking = false,
  warmup = false,
  intro = false,
) {
  if (step === "goal") return initialState(new Date(), "test");
  const state = miniCoursePreview(
    intro ? "familiar_topics" : speaking || warmup ? "complex_topics" : "simple_sentences",
    "work",
  );
  state.events = {};
  // A direct jump should seed only earlier answers so advancing doesn't skip questions.
  const steps = stepsFor(state.answers, true);
  const remaining = new Set(steps.slice(steps.indexOf(step)));
  const blank = initialState(new Date(), "test").answers;
  const answers = state.answers;
  if (remaining.has("interests")) answers.interests = blank.interests;
  if (remaining.has("level")) answers.level = blank.level;
  if (remaining.has("vocab_basic")) answers.vocabBasic = blank.vocabBasic;
  if (remaining.has("vocab_advanced")) {
    answers.vocabAdvanced = blank.vocabAdvanced;
    answers.estimatedLevel = null;
  }
  if (remaining.has("experience")) answers.experience = blank.experience;
  if (remaining.has("using_pain")) answers.usingPain = blank.usingPain;
  if (remaining.has("timing")) answers.usingPain.timing = null;
  if (remaining.has("learning_pain")) answers.learningPain = blank.learningPain;
  if (remaining.has("availability")) answers.availability = blank.availability;
  for (const id of stepsFor(state.answers, true)) {
    if (id === step) break;
    state.events[id] = { completed_at: state.updatedAt };
  }
  if (step === "first_lesson" || step === "commitment") {
    const tier = intro ? 5 : speaking || warmup ? 6 : 3;
    const lesson = makeBudgetCourse(tier, "work", 0, state.answers);
    const placement = recordWordCheck(
      beginPlacement(tier, "work"),
      lesson.budget.prerequisiteIds,
    );
    if (intro) {
      state.answers.firstLesson = {
        ...state.answers.firstLesson,
        lessonId: lesson.id,
        coursePlacement: placement,
        phase: "intro",
        vocabularyKnownIds: lesson.match.filter(w=>placement.evidence[w.id]).map(w=>w.id),
        vocabularyChecked: true,
      };
      return state;
    }
    const build = grammarSteps(lesson.curriculum!).find(
      (s) =>
        s.kind === "practice" &&
        (speaking || warmup
          ? s.practice.kind === "writing" && s.practice.warmup
          : s.practice.kind === "build"),
    )!;
    state.answers.firstLesson = {
      ...state.answers.firstLesson,
      lessonId: lesson.id,
      coursePlacement: placement,
      xpAwarded: finish
        ? ["meaning", "build", "speaking"]
        : match
          ? []
          : ["meaning"],
      vocabularyChecked: true,
      ...(finish
        ? {
            selectedDrinkId: lesson.chat.expectedChoiceId,
            followUpReplyId: lesson.curriculum!.followUp!.expectedChoiceId,
          }
        : {}),
      ...(match
        ? {
            vocabularyKnownIds: [],
            vocabularyIndex: 0,
            vocabularyTesting: false,
          }
        : {}),
      phase: finish
        ? "follow_up"
        : match
          ? "vocabulary"
          : step === "commitment"
            ? "complete"
            : "frame",
      grammarStepId: build.id,
      ...(speaking &&
      build.kind === "practice" &&
      build.practice.kind === "writing" &&
      build.practice.warmup
        ? {
            writingResponses: {
              [build.id + ":warmup"]: JSON.stringify({
                phase: "say",
                slots: build.practice.warmup.answers.map((_, i) => i),
              }),
            },
          }
        : {}),
      completedAt: step === "commitment" ? state.updatedAt : null,
    };
  }
  return state;
}
