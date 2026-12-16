import {test} from "node:test";
import assert from "node:assert/strict";
import {initialState,parseFirstLesson} from "../../lib/onboarding/personalized/flow";
import {startingPointVariant,lessonWithoutStartingPoint} from "../../lib/onboarding/personalized/firstLesson/startingPoint";
import type {CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
test("new learners use the flag, existing lessons retain control, and assignments survive parsing",()=>{
 const a=initialState(new Date(),"test").answers;
 assert.equal(startingPointVariant(a,"test"),"test");
 a.firstLesson.lessonId="existing";assert.equal(startingPointVariant(a,"test"),"control");
 a.firstLesson.startingPointVariant="test";assert.equal(startingPointVariant(a,"control"),"test");
 assert.equal(parseFirstLesson(a.firstLesson).startingPointVariant,"test");
});
test("skip arm opens every selected level directly without placement state or inferred known words",()=>{
 for(const tier of [1,2,3,4,5,6] as CourseTier[])for(const goal of ["heritage","work","school","travel","everyday","other"] as const){
  const a=initialState(new Date(),"test").answers;a.goal.primary=goal;
  const {lesson,progress}=lessonWithoutStartingPoint(a,tier);
  assert.equal(lesson.template!.tier,tier);assert.equal(progress.phase,"intro");assert.equal(progress.startingPointVariant,"test");assert.equal(progress.coursePlacement,undefined);assert.deepEqual(progress.vocabularyKnownIds,[]);
 }
});

test("short courses stay bounded for every level and goal",()=>{
 for(const tier of [1,2,3,4,5,6] as CourseTier[])for(const goal of ["heritage","work","school","travel","everyday","other"] as const){
  const a=initialState(new Date(),"test").answers;a.goal.primary=goal;
  const {lesson}=lessonWithoutStartingPoint(a,tier);
  assert.equal(lesson.curriculum!.cards.length,1);assert.equal(lesson.curriculum!.practices.length,1);
  assert.equal(lesson.curriculum!.followUp,undefined);assert.equal(lesson.curriculum!.afterChat,undefined);
  assert.equal(lesson.curriculum!.vocabularyMatching,true);assert.ok(lesson.match.length>=2);
  assert.ok(lesson.build.chunks.length<=5);
  for(const p of [lesson.build.result,lesson.chat.huahua,...lesson.chat.choices,...Object.values(lesson.chat.responses)])assert.ok((p.hanzi.match(new RegExp("\\p{Script=Han}","gu"))??[]).length<=15,p.hanzi);
 }
});
