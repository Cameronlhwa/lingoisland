import {test} from "node:test";
import assert from "node:assert/strict";
import {makeBudgetCourse,type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {dragReplyPlans} from "../../lib/onboarding/personalized/firstLesson/dragReply";
test("every displayed onboarding phrase is at most 15 Han characters across all levels, goals and variants",()=>{
 function check(value:unknown,path:string){
  if(!value||typeof value!=="object")return;
  if("hanzi" in value&&typeof value.hanzi==="string")assert.ok((value.hanzi.match(/[一-鿿]/g)??[]).length<=15,`${path}: ${value.hanzi}`);
  for(const [key,child]of Object.entries(value))check(child,`${path}.${key}`);
 }
 for(const tier of [1,2,3,4,5,6] as CourseTier[])for(const goal of ["heritage","work","school","travel","everyday","other"] as const)for(const variant of [0,1])for(const firstLevelVariant of ["control","test"] as const){
  const lesson=makeBudgetCourse(tier,goal,variant,{firstLevelVariant} as never);check(lesson,lesson.id);
  for(const practice of lesson.curriculum!.practices){
   const banks=practice.kind==="writing"?dragReplyPlans(practice).map(plan=>plan.chunks):practice.kind==="build"?[practice.build.chunks.map(c=>c.label)]:[];
   for(const chunks of banks)for(const chunk of chunks)assert.ok(chunk.length<=8,`${lesson.id}: ${chunk}`);
  }
 }
});
