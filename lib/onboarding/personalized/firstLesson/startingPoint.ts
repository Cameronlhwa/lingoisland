import type {OnboardingAnswers} from "../flow";
import type {FirstLevelVariant} from "../experiment";
import {type CourseTier} from "./budgetCourseContent";
import {makeShortCourse} from "./shortCourse";
import {EMPTY_FIRST_LESSON} from "./types";
import {vocabularyEvidence} from "./templates";
/** Existing lessons stay in their original arm; new assignments persist through reload. */
export function startingPointVariant(answers:OnboardingAnswers,assigned:FirstLevelVariant):FirstLevelVariant {
 return answers.firstLesson.startingPointVariant ?? (answers.firstLesson.lessonId ? "control" : assigned);
}
export function lessonWithoutStartingPoint(answers:OnboardingAnswers,tier:CourseTier){
 const lesson=makeShortCourse(tier,answers.goal.primary??"other",answers);
 const known=vocabularyEvidence(answers).known;
 const progress={...EMPTY_FIRST_LESSON,startingPointVariant:"test" as const,lessonId:lesson.id,vocabularyChecked:true,vocabularyKnownIds:lesson.match.filter(word=>known.has(word.hanzi)).map(word=>word.id)};
 return {lesson,progress};
}
