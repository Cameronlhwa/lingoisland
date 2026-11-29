import test from "node:test";
import assert from "node:assert/strict";
import {writingCompletion} from "../../lib/onboarding/personalized/firstLesson/writing";
import {makeBudgetCourse} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {GOALS} from "../../lib/onboarding/personalized/goals";
test("level 4 comparison tasks have a supplied sentence frame with a valid complete example",()=>{
 for(const goal of GOALS)for(const variant of [0,1]){
  const task=makeBudgetCourse(4,goal.key,variant).curriculum!.blocks![1].practice;
  assert.equal(task.kind,"writing");if(task.kind!=="writing")continue;
  assert.deepEqual(task.completion,{prefix:"我觉得",suffix:"。"});
  assert.ok(task.sample.hanzi.startsWith(task.completion!.prefix));
  assert.ok(task.sample.hanzi.endsWith(task.completion!.suffix));
 }
});
test("free writing and other prompt formats keep their existing answer box",()=>{
 for(const prompt of ["Make your own question using 还是.","Combine these ideas: 我喜欢中文。", "Complete: ___ and ___"])
  assert.equal(writingCompletion(prompt),null);
});
