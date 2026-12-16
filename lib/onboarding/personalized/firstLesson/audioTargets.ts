import { makeShortCourse } from "./shortCourse";
import { LESSON_BANK } from "./bank";
import { CHAT_TEMPLATES } from "./templates";
import { makeBudgetCourse, type CourseTier } from "./budgetCourseContent";
import type { OnboardingAnswers } from "../flow";
import { isPronunciationWord } from "../pronunciation";

const clean = (text: string) => text.replace(/[，。！？、,.!?\s]/g, "");
let targets: Set<string> | undefined;
/** Only shipped lesson content can spend onboarding audio credits. */
export function isOnboardingAudioTarget(text: string): boolean {
  if (!targets) {
    const allowed = new Set<string>();
    const collect = (value: unknown): void => {
      if (typeof value === "string") {
        if (/[\u3400-\u9fff]/.test(value)) allowed.add(clean(value));
      } else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") {
        const facts=(value as {combineFacts?:{hanzi:string}[]}).combineFacts;
        if(Array.isArray(facts))collect(facts.map(fact=>fact.hanzi).join(""));
        Object.values(value).forEach(collect);
      }
    };
    collect(LESSON_BANK);
    collect(CHAT_TEMPLATES);
    for (const goal of ["heritage", "work", "school", "travel", "everyday", "other"] as const) {
      for (const tier of [1,2,3,4,5,6] as CourseTier[]) {
        collect(makeShortCourse(tier,goal,{goal:{primary:goal},interests:{keys:[]},firstLevelVariant:"control"} as unknown as OnboardingAnswers));
        for (const variant of [0,1]) {
          for (const firstLevelVariant of ["control", "test"] as const) {
            collect(makeBudgetCourse(tier, goal, variant, {goal:{primary:goal}, interests:{keys:[]}, firstLevelVariant} as unknown as OnboardingAnswers));
          }
        }
      }
    }
    targets = allowed;
  }
  return targets.has(clean(text)) || isPronunciationWord(text);
}
