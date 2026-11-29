import {test} from "node:test";
import assert from "node:assert/strict";
import {makeBudgetCourse} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {acceptedWarmupSentence} from "../../lib/onboarding/personalized/firstLesson/warmupAnswer";
import {isUpdatedPronunciationTarget} from "../../lib/onboarding/personalized/firstLesson/curriculum";
import {isOnboardingAudioTarget} from "../../lib/onboarding/personalized/firstLesson/audioTargets";
import type {OnboardingAnswers} from "../../lib/onboarding/personalized/flow";

test("interchangeable onboarding orders preserve grammar and their own speaking targets",()=>{
 let alternatives=0;
 for(const tier of [5,6] as const)for(const goal of ["heritage","work","school","travel","everyday","other"] as const)for(const variant of [0,1]){
  const lesson=makeBudgetCourse(tier,goal,variant,{goal:{primary:goal},interests:{keys:[]}} as unknown as OnboardingAnswers);
  for(const task of lesson.curriculum!.practices){
   if(task.kind!=="writing"||!task.warmup)continue;
   const warmup=task.warmup;
   assert.equal(acceptedWarmupSentence(warmup,warmup.answers.map((_,i)=>i)),warmup.sentence);
   assert.equal(acceptedWarmupSentence(warmup,warmup.answers.map(()=>0)),null);
   assert.equal(acceptedWarmupSentence(warmup,warmup.answers.map(()=>null)),null);
   for(const alternative of warmup.alternatives??[]){
    alternatives++;
    assert.equal(acceptedWarmupSentence(warmup,alternative.order),alternative.sentence);
    assert.equal(warmup.fragments.map((fragment,index)=>fragment+(warmup.answers[alternative.order[index]]?.hanzi??"")).join(""),alternative.sentence.hanzi);
    assert.ok(isUpdatedPronunciationTarget(alternative.sentence.hanzi));
    assert.ok(isOnboardingAudioTarget(alternative.sentence.hanzi));
    const bad=[...alternative.order];[bad[0],bad[1]]=[bad[1],bad[0]];
    assert.equal(acceptedWarmupSentence(warmup,bad),null);
   }
   if(tier===5&&task.required.includes("而且"))assert.equal(warmup.alternatives?.length,1);
   if(tier===6&&goal==="heritage"&&task.required.includes("在我看来")){
    assert.equal(warmup.alternatives?.[0].sentence.hanzi,"在我看来，习惯和传统可以改变。");
   }
  }
 }
 assert.equal(alternatives,14);
});
