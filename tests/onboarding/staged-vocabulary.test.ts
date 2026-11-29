import {test} from "node:test";
import assert from "node:assert/strict";
import {makeBudgetCourse} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {grammarSteps} from "../../lib/onboarding/personalized/firstLesson/grammarSequence";
import {groupedVocabularyBatch} from "../../lib/onboarding/personalized/firstLesson/vocabulary";
import {parseFirstLesson} from "../../lib/onboarding/personalized/flow";
import {curriculumProgress} from "../../lib/onboarding/personalized/firstLesson/lessonProgress";
import {EMPTY_FIRST_LESSON} from "../../lib/onboarding/personalized/firstLesson/types";
import {GOALS} from "../../lib/onboarding/personalized/goals";

test("every block includes its grammar in word practice and uses at most three matching items for every familiarity combination",()=>{
 for(const tier of [3,4,5,6] as const)for(const goal of GOALS)for(const variant of [0,1]){
  const lesson=makeBudgetCourse(tier,goal.key,variant);
  for(const step of grammarSteps(lesson.curriculum!)){
   if(step.kind==="teach"||step.practice.kind!=="vocabulary")continue;
   const words=step.practice.words.map(w=>({...w,label:w.meaning,visual:"word"}));
   assert.ok(words.some(w=>lesson.budget.grammarIds.includes(w.id)));
   assert.equal(new Set(words.map(w=>w.id)).size,words.length);
   for(let mask=0;mask<2**words.length;mask++){
    const known=words.filter((_,i)=>mask&(1<<i)).map(w=>w.id),seen=new Set(known),taught:string[]=[];
    const unknown=words.filter(w=>!known.includes(w.id));
    for(let index=0;index<unknown.length;){
     const group=groupedVocabularyBatch(words,[],known,index)!;
     assert.ok(group.batch.length>=1&&group.batch.length<=3);
     group.batch.forEach(w=>{assert.ok(!known.includes(w.id));seen.add(w.id);taught.push(w.id);});
     assert.ok(group.quizPairs.length>=2&&group.quizPairs.length<=3);
     assert.ok(group.quizPairs.every(w=>seen.has(w.id)),"No untaught distractors");
     // A full three-word batch can contain topic words; grammar is covered by the block’s other rounds.
     index+=group.batch.length;
    }
    assert.deepEqual(taught,unknown.map(w=>w.id));
   }
  }
 }
});
test("per-block word and matching checkpoints survive normalization without accepting invalid keys",()=>{
 const p=parseFirstLesson({vocabularySteps:{"before-after:words":{index:2,testing:true},"state-view:words":{index:999,testing:"true"},"<script>":{index:1}}});
 assert.deepEqual(p.vocabularySteps,{"before-after:words":{index:2,testing:true},"state-view:words":{index:30,testing:false}});
 assert.deepEqual(parseFirstLesson(JSON.parse(JSON.stringify(p))).vocabularySteps,p.vocabularySteps);
});
test("progress advances during individual word slides and their matching round",()=>{
 const lesson=makeBudgetCourse(3,"heritage"),step="possibility:words";
 const values=[{index:0,testing:false},{index:1,testing:false},{index:2,testing:false},{index:2,testing:true}].map(value=>curriculumProgress(lesson,{...EMPTY_FIRST_LESSON,phase:"frame",grammarStepId:step,vocabularySteps:{[step]:value}}));
 for(let i=1;i<values.length;i++)assert.ok(values[i]>values[i-1]);
 assert.ok(curriculumProgress(lesson,{...EMPTY_FIRST_LESSON,phase:"frame",grammarStepId:"possibility:create"})>values[3]);
});
test("planning prompts connect related activities and use a meaningful before/after arrangement",()=>{
 for(const variant of [0,1]){
  const family=makeBudgetCourse(3,"heritage",variant);
  assert.match(family.targets[0].hanzi,/能回家做饭/);assert.doesNotMatch(family.targets[0].hanzi,/不能做饭/);
  assert.equal(family.targets[1].hanzi,"我吃饭以后能帮忙。");
  assert.equal(makeBudgetCourse(3,"work",variant).targets[1].hanzi,"我下班以后能休息。");
  assert.equal(makeBudgetCourse(3,"school",variant).targets[1].hanzi,"我考试以前能练习。");
 }
});
test("comparisons give each option a distinct advantage and viewpoints stay relevant to the actual issue",()=>{
 const family=makeBudgetCourse(4,"heritage");
 assert.equal(family.targets[1].hanzi,"我觉得饺子比面条更好吃，面条比饺子更清淡。");
 const work=makeBudgetCourse(6,"work");assert.match(work.targets[1].hanzi,/选择工作地点让工作安排更灵活/);assert.doesNotMatch(work.targets[1].hanzi,/工作时间更灵活/);
 const apps=makeBudgetCourse(6,"other");assert.match(apps.targets[0].hanzi,/学习语言不能只用手机应用/);
});

test("every typed task identifies its topic, pattern, and word meanings without requiring a prior slide",()=>{
 for(const tier of [4,5,6] as const)for(const goal of GOALS)for(const variant of [0,1]){
  const lesson=makeBudgetCourse(tier,goal.key,variant);
  for(const practice of lesson.curriculum!.practices){
   if(practice.kind!=="writing")continue;
   assert.ok(practice.task?.title);assert.ok(practice.task.context);assert.ok(practice.task.pattern);
   assert.doesNotMatch(practice.prompt,/same issue/);
   assert.ok(practice.required.every(word=>practice.task!.words?.some(w=>w.hanzi===word)));
   assert.ok(practice.task.question?.hanzi.endsWith("？"));
   assert.ok(practice.task.instruction);
   assert.ok(practice.task.words?.every(w=>w.meaning));
   if(tier===6){
    assert.match(practice.task.context,/\?$/);
    assert.match(practice.rubric,/optional/);
   }
  }
 }
});
