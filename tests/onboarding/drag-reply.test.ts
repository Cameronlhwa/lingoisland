import {isOnboardingAudioTarget} from "../../lib/onboarding/personalized/firstLesson/audioTargets";
import {sanitizeOnboardingProps} from "../../lib/onboarding/personalized/analytics";
import {test} from "node:test";
import assert from "node:assert/strict";
import {makeBudgetCourse,type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {dragReplyChunks,dragReplyPlans,dragReplyDraft,acceptedDragReply} from "../../lib/onboarding/personalized/firstLesson/dragReply";
import {parseState,initialState} from "../../lib/onboarding/personalized/flow";
import {previewStorageKey} from "../../lib/testing/config";
import type {OnboardingAnswers} from "../../lib/onboarding/personalized/flow";

test("all typed onboarding tasks have a valid authored drag reply across topics and variants",()=>{
 let count=0;
 for(const tier of [1,2,3,4,5,6] as CourseTier[])for(const goal of ["heritage","work","school","travel","everyday","other"] as const)for(const variant of [0,1])for(const firstLevelVariant of ["control","test"] as const){
  const lesson=makeBudgetCourse(tier,goal,variant,{goal:{primary:goal},interests:{keys:[]},firstLevelVariant} as unknown as OnboardingAnswers);
  for(const practice of lesson.curriculum?.practices??[]){
   if(practice.kind!=="writing")continue;
   count++;
   assert.ok(practice.dragBuild,lesson.id);
   const chunks=dragReplyChunks(practice),order=chunks.map((_,i)=>i);
   assert.equal(acceptedDragReply(practice,order),practice.sample,lesson.id);
   assert.equal(acceptedDragReply(practice,order.slice(1)),null);
   assert.equal(acceptedDragReply(practice,order.map(()=>0)),null);
   const wrong=[...order];[wrong[0],wrong[1]]=[wrong[1],wrong[0]];
   assert.equal(acceptedDragReply(practice,wrong),null);
  }
 }
 assert.equal(count,120);
});
test("drag assignments survive parsing and admin previews have separate storage",()=>{
 const state=initialState(new Date());state.answers.dragReplyVariant="test";
 assert.equal(parseState(state)?.answers.dragReplyVariant,"test");
 assert.notEqual(previewStorageKey("control","test"),previewStorageKey("control","control"));
});

test("onboarding analytics retains the independent drag experiment assignment",()=>{
 assert.deepEqual(sanitizeOnboardingProps({drag_reply_variant:"test","$feature/drag-and-drop-for-higher-levels":"test"}),{drag_reply_variant:"test","$feature/drag-and-drop-for-higher-levels":"test"});
});

test("advanced replies keep supporting clauses together and preserve alternate ideas",()=>{
 const lesson=makeBudgetCourse(6,"heritage",0);
 const practice=lesson.curriculum!.practices.find(p=>p.kind==="writing")!;
 if(practice.kind!=="writing")throw Error("Missing task");
 assert.deepEqual(dragReplyChunks(practice),["在我看来","传统和习惯能改"]);
 const alternative=dragReplyPlans(practice).findIndex(plan=>plan.phrase.hanzi==="在我看来，习惯和传统能改。");
 assert.ok(alternative>=0);
 assert.deepEqual(dragReplyChunks(practice,alternative),["在我看来","习惯和传统能改"]);
 assert.equal(acceptedDragReply(practice,[0,1],alternative)?.hanzi,"在我看来，习惯和传统能改。");
});

test("level 5 combines two taught facts across every topic, accepting either item first",()=>{
 for(const goal of ["heritage","work","school","travel","everyday","other"] as const)for(const variant of [0,1]){
  const lesson=makeBudgetCourse(5,goal,variant,{goal:{primary:goal},interests:{keys:[]}} as unknown as OnboardingAnswers);
  const task=lesson.curriculum!.practices.find(p=>p.kind==="writing")!;
  if(task.kind!=="writing")throw Error("Missing task");
  assert.equal(task.task?.combineFacts?.length,2);
  assert.ok(isOnboardingAudioTarget(task.task!.combineFacts!.map(fact=>fact.hanzi).join("")));
  for(const fact of task.task!.combineFacts!)assert.ok(task.prompt.includes(fact.hanzi));
  assert.ok(task.rubric.includes("Either item may come first"));
  const alternative=task.dragAlternatives![0],planIndex=dragReplyPlans(task).findIndex(plan=>plan.phrase.hanzi===alternative.hanzi);
  assert.ok(planIndex>=0);
  const chunks=dragReplyChunks(task,planIndex),used=new Set<number>(),order:number[]=[];
  let text=alternative.hanzi.replace(/[，。\s]/g,"");
  while(text){const index=chunks.findIndex((chunk,i)=>!used.has(i)&&text.startsWith(chunk));assert.ok(index>=0);used.add(index);order.push(index);text=text.slice(chunks[index].length);}
  assert.equal(acceptedDragReply(task,order,planIndex),alternative);
 }
});

test("而且 combines both descriptions across every topic and accepts either order",()=>{
 for(const goal of ["heritage","work","school","travel","everyday","other"] as const)for(const variant of [0,1]){
  const lesson=makeBudgetCourse(5,goal,variant,{goal:{primary:goal},interests:{keys:[]}} as unknown as OnboardingAnswers);
  const task=lesson.curriculum!.practices.filter(p=>p.kind==="writing")[1];
  if(task.kind!=="writing")throw Error("Missing task");
  assert.equal(task.task?.combineFacts?.length,2);
  for(const fact of task.task!.combineFacts!)assert.ok(task.prompt.includes(fact.hanzi));
  assert.ok(isOnboardingAudioTarget(task.task!.combineFacts!.map(fact=>fact.hanzi).join("")));
  const alternative=task.dragAlternatives![0],planIndex=dragReplyPlans(task).findIndex(plan=>plan.phrase.hanzi===alternative.hanzi);
  assert.ok(planIndex>=0);
  const chunks=dragReplyChunks(task,planIndex),used=new Set<number>(),order:number[]=[];
  let text=alternative.hanzi.replace(/[，。\s]/g,"");
  while(text){const index=chunks.findIndex((chunk,i)=>!used.has(i)&&text.startsWith(chunk));assert.ok(index>=0);used.add(index);order.push(index);text=text.slice(chunks[index].length);}
  assert.equal(acceptedDragReply(task,order,planIndex),alternative);
 }
});

test("all six levels use at most five phrase tiles without dropping sentence content",()=>{
 for(const tier of [1,2,3,4,5,6] as CourseTier[])for(const goal of ["heritage","work","school","travel","everyday","other"] as const)for(const variant of [0,1])for(const firstLevelVariant of ["control","test"] as const){
  const lesson=makeBudgetCourse(tier,goal,variant,{firstLevelVariant} as OnboardingAnswers);
  for(const practice of lesson.curriculum!.practices){
   if(practice.kind==="build") {
    assert.ok(practice.build.chunks.length>=2&&practice.build.chunks.length<=5,lesson.id);
    assert.equal(practice.build.chunks.map(c=>c.label).join(""),practice.build.result.hanzi.replace(/[，。！？、；：\s]/g,""));
   }
   if(practice.kind!=="writing")continue;
   for(const [planIndex,plan] of Array.from(dragReplyPlans(practice).entries())){
    assert.ok(plan.chunks.length>=2&&plan.chunks.length<=5,lesson.id);
    assert.equal(plan.chunks.join(""),plan.phrase.hanzi.replace(/[，。！？、；：\s]/g,""));
    assert.equal(acceptedDragReply(practice,plan.chunks.map((_,i)=>i),planIndex),plan.phrase);
    if(tier===5&&practice.required.includes("除了"))assert.match(plan.chunks[0],/^除了.+以外$/);
   }
  }
 }
});
test("saved tile positions resume only with the matching compound signature",()=>{
 const task=makeBudgetCourse(5,"work",0).curriculum!.practices[0];
 if(task.kind!=="writing")throw Error("Missing task");
 const chunks=dragReplyChunks(task);
 const saved=JSON.stringify({version:3,planIndex:0,signature:JSON.stringify(chunks),order:[0]});
 assert.deepEqual(dragReplyDraft(task,saved),{planIndex:0,order:[0]});
 for(const bad of [JSON.stringify({version:2,order:[0]}),saved.replace(chunks[0],"changed"),JSON.stringify({version:3,planIndex:0,signature:JSON.stringify(chunks),order:[0,0]}),"invalid"]){assert.deepEqual(dragReplyDraft(task,bad),{planIndex:0,order:[]});}
});
