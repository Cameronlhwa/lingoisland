import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBudgetCourse } from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import { grammarSteps } from "../../lib/onboarding/personalized/firstLesson/grammarSequence";
import { reviewWriting } from "../../lib/onboarding/personalized/firstLesson/writing";
import {isUpdatedPronunciationTarget} from "../../lib/onboarding/personalized/firstLesson/curriculum";
import { GOALS } from "../../lib/onboarding/personalized/goals";
import { parseFirstLesson } from "../../lib/onboarding/personalized/flow";
import { curriculumProgress } from "../../lib/onboarding/personalized/firstLesson/lessonProgress";
import { EMPTY_FIRST_LESSON } from "../../lib/onboarding/personalized/firstLesson/types";

for (const tier of [3,4,5,6] as const) test(`level ${tier}: all topics and variants have two complete teaching blocks and two valid messages`, () => {
 for (const goal of GOALS) for (const variant of [0,1]) {
  const lesson=makeBudgetCourse(tier,goal.key,variant), c=lesson.curriculum!, steps=grammarSteps(c);
  assert.equal(c.blocks!.length,2);
  assert.deepEqual(steps.map(s=>s.kind==="teach"?"teach":s.practice.kind),["teach","vocabulary",tier<=4?"build":"writing","teach","vocabulary",tier===3?"build":"writing"]);
  assert.equal(new Set(steps.map(s=>s.id)).size,6);
  const extra=tier===5&&goal.key==="heritage"?1:0;
  assert.equal(lesson.budget.topicIds.length,4+extra);
  if(extra) {
   const first=c.blocks![0];
   assert.ok(first.words.some(word=>word.hanzi==="庆祝"&&word.pinyin&&word.meaning==="celebrate"));
   assert.equal(first.practice.kind,"writing");
   if(first.practice.kind==="writing") {
    assert.ok(first.practice.task!.question!.hanzi.includes("庆祝"));
    assert.ok(first.practice.task!.words!.some(word=>word.hanzi==="庆祝"));
   }
  }
  assert.equal(lesson.match.length,tier===4||tier===5?8+extra:7);
  assert.deepEqual(c.blocks!.flatMap(b=>b.words.map(w=>w.id)),lesson.budget.topicIds);
  assert.equal(lesson.budget.foundationIds!.length,0);
  for (const block of c.blocks!) {
   assert.equal(block.words.length,block===c.blocks![0]?2+extra:2);
   assert.ok(block.card.examples.every(e=>e.pinyin&&e.meaning));
   const task=block.practice;
   if(task.kind==="writing" && tier>=5)assert.ok(task.warmup,`${lesson.id}: missing guided practice`);
   if(task.kind==="writing"&&task.warmup) {
    assert.ok(isUpdatedPronunciationTarget(task.warmup.sentence.hanzi.replace(/[，。！？、\s]/g,"")));
    assert.equal(task.warmup.fragments.length,task.warmup.answers.length+1);
    assert.equal(task.warmup.fragments.map((fragment,i)=>fragment+(task.warmup!.answers[i]?.hanzi??"")).join(""),task.warmup.sentence.hanzi);
    if(goal.key==="heritage" && task.required.includes("除了")) {
     assert.ok(task.warmup.sentence.hanzi.includes("生日"));
     assert.notEqual(task.warmup.sentence.hanzi,task.sample.hanzi);
     assert.ok(!task.task!.question!.hanzi.includes("生日"));
    }
    assert.ok(task.warmup.answers.length>=1 && task.warmup.answers.length<=3);
    if(task.required.includes("除了"))assert.deepEqual(task.warmup.answers.map(word=>word.hanzi),["除了","以外","还"]);
   }
   if(task.kind==="writing")assert.equal(reviewWriting(task,task.sample.hanzi).status,"correct",`${lesson.id}: ${task.prompt}`);
   const sentence=task.kind==="writing"?task.sample.hanzi:task.kind==="build"?task.build.result.hanzi:"";
   for(const word of block.words)assert.ok((sentence+(task.kind==="writing"?task.dragAlternatives?.map(p=>p.hanzi).join("")??"":"")).includes(word.hanzi),`${lesson.id}: ${word.hanzi} must be applied immediately`);
  }
  const turns=[lesson.chat,c.followUp!];
  for(const turn of turns){
   assert.ok(turn.mission?.task);assert.ok(turn.huahua.meaning);
   const correct=turn.choices.find(w=>w.id===turn.expectedChoiceId)!;
   assert.ok(correct);assert.ok(turn.responses[correct.id]);
   assert.equal(turn.choices.filter(w=>w.id===correct.id).length,1);
   assert.notEqual(turn.choices[0].hanzi,turn.choices[1].hanzi);
  }
  assert.equal(lesson.chat.responses[lesson.chat.expectedChoiceId!].hanzi,c.followUp!.huahua.hanzi);
  const first=lesson.chat.choices.find(w=>w.id===lesson.chat.expectedChoiceId)!.hanzi;
  const second=c.followUp!.choices.find(w=>w.id===c.followUp!.expectedChoiceId)!.hanzi;
  for(const term of tier===3?["能"]:tier===4?["或者"]:tier===5?["除了","以外","还"]:["在我看来"])assert.ok(first.includes(term));
  for(const term of tier===3?[goal.key==="school"||goal.key==="other"?"以前":"以后"]:tier===4?["比","更"]:tier===5?["而且"]:["一方面","另一方面"])assert.ok(second.includes(term));
  if(tier===6)assert.doesNotMatch(JSON.stringify(c),/然而|的角度来看/);
  const saved=parseFirstLesson({...EMPTY_FIRST_LESSON,lessonId:lesson.id,phase:"frame",grammarStepId:steps[5].id,writingResponses:{[steps[5].id]:"我的回答。"}});
  assert.equal(saved.grammarStepId,steps[5].id);assert.equal(saved.writingResponses![steps[5].id],"我的回答。");
  let previous=0;
  for(const step of steps){const value=curriculumProgress(lesson,{...EMPTY_FIRST_LESSON,phase:"frame",grammarStepId:step.id});assert.ok(value>=previous);previous=value;}
  const firstChat=curriculumProgress(lesson,{...EMPTY_FIRST_LESSON,phase:"chat",selectedDrinkId:lesson.chat.expectedChoiceId!});
  const followChat=curriculumProgress(lesson,{...EMPTY_FIRST_LESSON,phase:"follow_up",selectedDrinkId:lesson.chat.expectedChoiceId!,followUpReplyId:c.followUp!.expectedChoiceId!});
  assert.ok(firstChat<100);assert.ok(followChat>=firstChat&&followChat<100);
 }
});
