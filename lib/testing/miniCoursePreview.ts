import type { FirstLevelVariant } from "@/lib/onboarding/personalized/experiment";
import { initialState, stepsFor, type OnboardingState } from "@/lib/onboarding/personalized/flow";
import { DEFAULT_INTERESTS_BY_GOAL, type GoalKey } from "@/lib/onboarding/personalized/goals";
import { levelForSelfReport, type SelfReportKey } from "@/lib/onboarding/personalized/levels";

export const MINI_COURSE_PREVIEWS: readonly { level: SelfReportKey; title: string; concepts: string }[] = [
 { level: "new", title: "Greet people", concepts: "你好 · 大家好 · personalized greetings" },
 { level: "few_words", title: "Say what you can do", concepts: "会 · 不会 · 吗" },
 { level: "simple_sentences", title: "Say what’s possible", concepts: "能 · 不能 · familiar 吗 questions" },
 { level: "basic_conversations", title: "Make choices", concepts: "还是 · 或者 · 更 · writing and reading" },
 { level: "familiar_topics", title: "Connect your ideas", concepts: "除了…以外，还…" },
 { level: "complex_topics", title: "Discuss different views", concepts: "观点 · 角度 · two-sided discussion" },
];

export const SHORT_COURSE_PREVIEWS: typeof MINI_COURSE_PREVIEWS = [
 { level: "new", title: "Say what you like", concepts: "我喜欢 · likes and preferences" },
 { level: "few_words", title: "Show a skill", concepts: "会 · learned skills" },
 { level: "simple_sentences", title: "Make a plan", concepts: "能 · availability" },
 { level: "basic_conversations", title: "Compare two options", concepts: "比 · 更" },
 { level: "familiar_topics", title: "Combine two facts", concepts: "除了…以外，还…" },
 { level: "complex_topics", title: "Explain both sides", concepts: "一方面…另一方面…" },
];

/** A fresh, local-only test profile. Normal onboarding never calls this shortcut. */
export function miniCoursePreview(level: SelfReportKey, goal: GoalKey, now = new Date(), firstLevel: FirstLevelVariant = "control"): OnboardingState {
 const state = initialState(now, "test"), a = state.answers;
 a.goal.primary = goal;
 a.firstLevelVariant = firstLevel;
 a.interests.keys = [...DEFAULT_INTERESTS_BY_GOAL[goal]];
 a.level.selfReport = level;
 a.estimatedLevel = levelForSelfReport(level);
 a.experience.key = level === "new" ? "not_started" : "under_6_months";
 // The lesson's own familiarity check remains available; no words are assumed known.
 a.vocabBasic = { shownIds: ["wo", "ni"], selectedIds: [], noneKnown: true };
 a.vocabAdvanced = { shownIds: [], selectedIds: [], noneKnown: false, skipped: true };
 a.usingPain = { keys: ["want_to_improve"], timing: "ongoing", upcomingText: null };
 a.learningPain = { keys: ["not_relevant"], hesitations: ["dont_know_where_start"] };
 a.availability = { minutes: "10", days: "5", session: null };
 for (const step of stepsFor(a, true)) {
  if (step === "first_lesson") break;
  state.events[step] = { completed_at: state.updatedAt };
 }
 return state;
}
