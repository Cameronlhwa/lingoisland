import test from "node:test";
import assert from "node:assert/strict";
import { makeBudgetCourse } from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import { GOALS } from "../../lib/onboarding/personalized/goals";

test("all 72 onboarding courses have translations without generic sentence placeholders", () => {
 for (const tier of [1,2,3,4,5,6] as const) for (const goal of GOALS) for (const variant of [0,1]) {
  const lesson = makeBudgetCourse(tier, goal.key, variant);
  const inspect = (value: unknown): void => {
   if (!value || typeof value !== "object") return;
   const item = value as Record<string, unknown>;
   if (typeof item.meaning === "string") {
    assert.ok(item.meaning.trim(), lesson.id);
    assert.doesNotMatch(item.meaning, /There is a benefit|first activity|this group’s perspective|Balance the needs and considerations|undefined/, lesson.id);
   }
   if (typeof item.translation === "string") assert.doesNotMatch(item.translation, /first activity|undefined/, lesson.id);
   Object.values(item).forEach(inspect);
  };
  inspect(lesson);
  if(tier>=3)for(const block of lesson.curriculum!.blocks!)for(const word of block.words)assert.ok(word.meaning&&word.pinyin);
 }
});
