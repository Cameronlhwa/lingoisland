import { test } from "node:test";
import assert from "node:assert/strict";
import { isOnboardingAudioTarget } from "../../lib/onboarding/personalized/firstLesson/audioTargets";
import { makeShortCourse } from "../../lib/onboarding/personalized/firstLesson/shortCourse";
import {
  initialState,
  parseAnswers,
} from "../../lib/onboarding/personalized/flow";
test("retired graphics assignments are ignored on resume", () => {
  for (const value of ["control", "test"]) {
    const old = {...initialState(new Date(), "test").answers, graphicsVariant:value};
    assert.equal("graphicsVariant" in parseAnswers(old),false);
  }
});
test("audio validator covers every new word, target and chat turn", () => {
  for (const goal of [
    "work",
    "school",
    "travel",
    "heritage",
    "everyday",
    "other",
  ] as const)
    for (const tier of [1, 2, 3, 4, 5, 6] as const) {
      const lesson = makeShortCourse(
        tier,
        goal,
        initialState(new Date(), "test").answers,
      );
      for (const phrase of [
        ...lesson.match,
        ...lesson.targets,
        lesson.chat.huahua,
        ...lesson.chat.choices,
        ...Object.values(lesson.chat.responses),
      ])
        assert.ok(isOnboardingAudioTarget(phrase.hanzi), phrase.hanzi);
    }
  assert.equal(isOnboardingAudioTarget("这是不属于课程的任意文本"), false);
});

test("wrong replies explain the actual meaning and comparison accepts either quality", async () => {
  const { makeBudgetCourse } =
    await import("../../lib/onboarding/personalized/firstLesson/budgetCourseContent");
  const meanings = [
    "I don’t like it.",
    "I don’t know how to speak Chinese.",
    "I can’t come today.",
    "Both are the same.",
    "I only like this one.",
    "There are only advantages.",
  ];
  const answers = initialState(new Date(), "test").answers;
  answers.goal.primary = "work";
  for (const level of [1, 2, 3, 4, 5, 6] as const) {
    const { chat } = makeShortCourse(level, "work", answers);
    assert.equal(
      chat.choices.find((c) => c.id !== chat.expectedChoiceId)?.meaning,
      meanings[level - 1],
    );
  }
  for (const variant of [0, 1]) {
    const task = makeBudgetCourse(4, "work", variant, answers).curriculum!
      .blocks![1].practice;
    if (task.kind !== "writing") assert.fail("Expected comparison writing");
    assert.equal(task.task?.question?.hanzi, "你觉得哪个更好？");
    assert.match(task.dragAlternatives![0].hanzi, /比.+更/);
  }
});
