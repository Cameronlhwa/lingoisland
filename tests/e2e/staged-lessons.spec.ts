import {test, expect, type Page} from "@playwright/test";
import {initialState, LOCAL_STORAGE_KEY, stepsFor} from "../../lib/onboarding/personalized/flow";
import {makeBudgetCourse, type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {grammarSteps} from "../../lib/onboarding/personalized/firstLesson/grammarSequence";
import {beginPlacement, recordWordCheck} from "../../lib/onboarding/personalized/firstLesson/coursePlacement";
import {advanceLesson} from "./helpers/firstLesson";
import AxeBuilder from "@axe-core/playwright";
const levels=["new","few_words","simple_sentences","basic_conversations","familiar_topics","complex_topics"] as const;
async function setup(page:Page,tier:CourseTier,firstLevelVariant:"control"|"test"="control",known:string[]=[],checking=false){
 const state=initialState(new Date(),"test"), a=state.answers;
 a.firstLevelVariant=firstLevelVariant;a.goal.primary="heritage";a.level.selfReport=levels[tier-1];a.interests.keys=["food"];
 a.experience.key=tier===1?"not_started":"under_6_months";
 a.vocabBasic={shownIds:["wo","ni"],selectedIds:[],noneKnown:true};a.vocabAdvanced={shownIds:[],selectedIds:[],noneKnown:false,skipped:true};
 a.usingPain={keys:["want_to_improve"],timing:"ongoing",upcomingText:null};a.learningPain={keys:["not_relevant"],hesitations:["dont_know_where_start"]};a.availability={minutes:"5",days:"3",session:null};
 const lesson=makeBudgetCourse(tier,"heritage",0,a);
 const confirmed=Array.from(new Set([...lesson.budget.prerequisiteIds,...known]));
 const placement=checking?beginPlacement(tier,"heritage",{},firstLevelVariant):recordWordCheck(beginPlacement(tier,"heritage",{},firstLevelVariant),confirmed);
 a.firstLesson={...a.firstLesson,lessonId:lesson.id,coursePlacement:placement,vocabularyKnownIds:confirmed,vocabularyChecked:true};
 for(const step of stepsFor(a)){if(step==="first_lesson")break;state.events[step]={completed_at:state.updatedAt};}
 await page.addInitScript(({state,key})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));
  HTMLMediaElement.prototype.play=function(){setTimeout(()=>this.dispatchEvent(new Event("ended")),10);return Promise.resolve();};
 },{state,key:LOCAL_STORAGE_KEY});
 await page.route("**/api/tts",r=>r.fulfill({json:{audioContent:"YXVkaW8="}}));
 await page.route("**/api/onboarding/writing",r=>{
  const body=r.request().postDataJSON();
  return r.fulfill({json:body.answer.includes("错误")?{status:"retry",feedback:"Use the required pattern and preserve the meaning."}:{status:"correct",feedback:"You expressed the intended meaning."}});
 });
 await page.route("**/flags/**",r=>r.fulfill({json:{featureFlags:{"mini-lesson-onboarding":"test","first-level-test":firstLevelVariant},featureFlagPayloads:{}}}));
 await page.route("**/api/onboarding/progress**",r=>r.fulfill({json:r.request().method()==="GET"?{account:{kind:"user",firstName:"Test"},progress:null}:{status:"saved",progress:r.request().postDataJSON().state}}));
 await page.route("**/api/onboarding/abandon**",r=>r.fulfill({json:{status:"ok"}}));
 await page.route("**/api/entitlements**",r=>r.fulfill({json:{isPro:false}}));
 await page.goto("/onboarding/journey?resume=first_lesson",{waitUntil:"domcontentloaded"});
 await expect(page.getByTestId(checking?"course-placement":"lesson-intro")).toBeVisible({timeout:60000});
 return lesson;
}
for(const tier of [1,2,3,4,5,6] as CourseTier[])test(`level ${tier}: full onboarding lesson completes, persists, and awards 50 XP`,async({page})=>{
 test.setTimeout(120000);await page.setViewportSize({width:390,height:844});const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
 await setup(page,tier);await advanceLesson(page,"complete");
 await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 if(tier>=3){await expect(page.getByTestId("lesson-follow-up-recap")).toBeVisible();const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).answers.firstLesson,LOCAL_STORAGE_KEY);expect(saved.selectedDrinkId).toBeTruthy();expect(saved.followUpReplyId).toBeTruthy();}
 await page.reload();await expect(page.getByTestId("lesson-complete")).toBeVisible();await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 expect((await new AxeBuilder({page}).include("#onboarding-main").withTags(["wcag2a","wcag2aa"]).analyze()).violations.map(v=>v.id)).toEqual([]);
 expect(errors).toEqual([]);
});
test("alternate first-level lesson still completes",async({page})=>{
 test.setTimeout(120000);await setup(page,1,"test");await advanceLesson(page,"complete");await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
});
for(const tier of [3,4,5,6] as const)test(`level ${tier}: both sentence tasks and both chat turns gate progression, including after reload`,async({page})=>{
 test.setTimeout(120000);await page.setViewportSize({width:390,height:844});const lesson=await setup(page,tier), steps=grammarSteps(lesson.curriculum!);
 await page.getByTestId("lesson-start").click();
 for(let index=0;index<steps.length;index++){
  const step=steps[index];await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step",step.id);
  if(step.kind==="teach")await page.getByTestId("grammar-continue").click();
  else if(step.practice.kind==="vocabulary"){
   const taught=new Set<string>(),matched=new Set<string>();let restored=false;
   for(let attempt=0;attempt<20;attempt++){
    if(await page.getByTestId("grammar-practice").getAttribute("data-grammar-step")!==step.id)break;
    const vocabulary=page.getByTestId("lesson-vocabulary"),stage=await vocabulary.getAttribute("data-vocabulary-step");
    if(stage==="teach"){
     await expect(vocabulary.locator('[lang="zh-CN"]')).toHaveCount(1);
     const word=await vocabulary.locator('[lang="zh-CN"]').innerText();taught.add(word);
     if(tier===3&&index===1&&taught.size===1)await page.screenshot({path:"/tmp/lingo-lesson-correction/single-word-slide.png",fullPage:true});
     await page.getByTestId("lesson-teach-continue").click();
    }else if(stage==="test"){
     const ids=(await vocabulary.getAttribute("data-quiz-ids"))!.split("|");expect(ids.length).toBeLessThanOrEqual(3);expect(ids.length).toBeGreaterThan(1);
     await expect(page.getByTestId("lesson-match-continue")).toBeDisabled();
     if(!restored){const batch=await vocabulary.getAttribute("data-batch-ids");await page.reload();await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-vocabulary-step","test");await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-batch-ids",batch!);restored=true;}
     for(const id of ids){await page.getByTestId(`match-tile-${id}`).click();await page.getByTestId(`match-slot-${id}`).click();matched.add(id);}
     await expect(page.getByTestId("lesson-match-continue")).toBeEnabled();
     if(tier===3&&index===1)await page.screenshot({path:"/tmp/lingo-lesson-correction/three-item-match.png",fullPage:true});
     expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
     await page.getByTestId("lesson-match-continue").click();
    }else await page.getByRole("button",{name:"Try a sentence",exact:true}).click();
   }
   expect(Array.from(taught).sort()).toEqual(step.practice.words.map(w=>w.hanzi).sort());
   for(const word of step.practice.words)expect(matched.has(word.id)).toBe(true);
   expect(step.practice.words.some(w=>lesson.budget.grammarIds.includes(w.id))).toBe(true);
  }else if(step.practice.kind==="build"){
   await expect(page.getByTestId("lesson-build-check")).toBeDisabled();
   const order=step.practice.build.order;
   for(const id of [...order].reverse())await page.getByTestId(`build-chunk-${id}`).click();
   await page.getByTestId("lesson-build-check").click();
   await expect(page.getByTestId("lesson-build-continue")).toHaveCount(0);
   // Undo the incorrect arrangement using the same accessible tiles.
   for(const _id of order)await page.getByTestId("lesson-build-tray").getByRole("button").first().click();
   await page.getByTestId(`build-chunk-${order[0]}`).dragTo(page.getByTestId("lesson-build-tray"));
   for(const id of order.slice(1))await page.getByTestId(`build-chunk-${id}`).click();
   await page.getByTestId("lesson-build-check").click();await page.getByTestId("lesson-build-continue").click();
  }else if(step.practice.kind==="writing"){
   const task = page.getByTestId("writing-task");
   await expect(task).toContainText(step.practice.task!.title);
   await expect(task).toContainText(step.practice.task!.context!);
   await expect(page.getByRole("heading",{name:"Your turn with Huahua",exact:true})).toBeVisible();
   await expect(page.getByRole("heading",{name:"Put it into practice.",exact:true})).toHaveClass(/sr-only/);
   await expect(task.getByRole("img",{name:"Huahua",exact:true})).toBeVisible();
   if(step.practice.task!.pattern === "在我看来，…") await expect(page.getByTestId("writing-answer")).toHaveAttribute("placeholder",step.practice.task!.pattern);
   else await expect(task).toContainText(step.practice.task!.pattern);
   if(!step.practice.completion) {
    const input = await page.getByTestId("writing-answer").boundingBox();
    expect(input!.height).toBeLessThanOrEqual(110);
   }
   if(tier===6 && step.id==="state-view:create") await page.screenshot({path:"/tmp/lingo-huahua-writing/level-6-view-mobile.png",fullPage:true});
   await expect(task.getByRole("button")).toHaveCount(0);
   await expect(page.getByRole("region",{name:"Conversation practice"})).toHaveCount(0);
   for(const word of step.practice.task!.words!) await expect(page.getByLabel("Words to use")).toContainText(word.meaning);
   if(tier===6 && step.id==="two-sides:create") {
    await expect(task.getByRole("listitem")).toHaveCount(2);
    await expect(task).toContainText("Should family traditions and customs change?");
    await expect(task).toContainText("traditions keep family members connected");
    await expect(task).toContainText("some customs can bring pressure");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const button = await page.getByTestId("writing-check").boundingBox();
    const input = await page.getByTestId("writing-answer").boundingBox();
    expect(button!.y).toBeGreaterThan(input!.y + input!.height);
    await page.screenshot({path:"/tmp/lingo-huahua-writing/level-6-two-sides-mobile.png",fullPage:true});
   }
   await expect(page.getByTestId("writing-check")).toBeDisabled();
   await page.getByTestId("writing-answer").fill("错误答案");await page.getByTestId("writing-check").click();
   await expect(page.getByTestId("writing-hint")).toBeVisible();await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step",step.id);
   const sample=step.practice.sample.hanzi, frame=step.practice.completion;
   const answer=frame?sample.slice(frame.prefix.length,frame.suffix?-frame.suffix.length:undefined):sample;
   await page.getByTestId("writing-answer").fill(answer);await page.reload();
   await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step",step.id);await expect(page.getByTestId("writing-answer")).toHaveValue(answer);
   await page.getByTestId("writing-check").click();await expect(page.getByTestId("writing-check")).toHaveText("Continue");await page.getByTestId("writing-check").click();
  }
 }
 await expect(page.getByTestId("chat-message-count")).toHaveText("Message 1 of 2");
 await expect(page.getByTestId("lesson-chat-skip-speak")).toBeDisabled();
 await page.getByTestId(`lesson-choice-${lesson.chat.choices.find(c=>c.id!==lesson.chat.expectedChoiceId)!.id}`).click();await page.getByTestId("lesson-chat-skip-speak").click();
 await expect(page.getByText("Delivered",{exact:true})).toHaveCount(0);
 await page.getByTestId(`lesson-choice-${lesson.chat.expectedChoiceId}`).click();await page.getByTestId("lesson-chat-skip-speak").click();
 await page.reload();await expect(page.getByText("Delivered",{exact:true})).toBeVisible();await expect(page.getByTestId("lesson-complete")).toHaveCount(0);
 await page.getByTestId("lesson-chat-finish").click();await expect(page.getByTestId("chat-message-count")).toHaveText("Message 2 of 2");
 await expect(page.getByTestId("chat-first-message")).toBeVisible();await expect(page.getByTestId("chat-question")).toContainText(lesson.curriculum!.followUp!.huahua.hanzi);
 const second=lesson.curriculum!.followUp!;
 await page.getByTestId(`lesson-choice-${second.choices.find(c=>c.id!==second.expectedChoiceId)!.id}`).click();await page.getByTestId("lesson-chat-skip-speak").click();
 await expect(page.getByTestId("lesson-complete")).toHaveCount(0);await expect(page.getByText("Delivered",{exact:true})).toHaveCount(0);
 await page.getByTestId(`lesson-choice-${second.expectedChoiceId}`).click();await page.getByTestId("lesson-chat-skip-speak").click();await page.getByTestId("lesson-chat-finish").click();
 await expect(page.getByTestId("lesson-complete")).toBeVisible();await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 if(tier===4||tier===6)await page.screenshot({path:`/tmp/lingo-staged/level-${tier}-complete.png`,fullPage:true});
});
test("upper-level familiarity check shows only learning items and never demotes for unfamiliar topic words",async({page})=>{
 const lesson=await setup(page,5,"control",[],true);
 await expect(page.locator('[data-testid^="known-word-"]')).toHaveCount(8);
 for(const word of lesson.budget.topicIds)await expect(page.getByTestId(`known-word-${word}`)).toBeVisible();
 for(const word of ["我","我们","也","因为","什么","自己"])await expect(page.getByTestId(`known-word-${word}`)).toHaveCount(0);
 await expect(page.getByText("A few words from this lesson")).toHaveCount(0);
 await page.getByTestId("vocabulary-know-none").click();await page.getByTestId("course-placement-continue").click();
 await expect(page.getByTestId("first-lesson")).toHaveAttribute("data-lesson-id",lesson.id);
});

test("recognized topic words skip teaching, and a grading outage cannot advance the lesson",async({page})=>{
 const lesson=makeBudgetCourse(6,"heritage");
 await setup(page,6,"control",[...lesson.budget.topicIds.slice(0,2),lesson.budget.grammarIds[0]]);
 await page.getByTestId("lesson-start").click();await page.getByTestId("grammar-continue").click();
 await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-vocabulary-step","known");
 await page.getByRole("button",{name:"Try a sentence",exact:true}).click();
 await page.getByRole("button",{name:"Show hint",exact:true}).click();await expect(page.getByTestId("writing-hint")).toBeVisible();
 const task=lesson.curriculum!.blocks![0].practice;if(task.kind!=="writing")throw Error("Expected typed task");
 await page.getByTestId("writing-answer").fill(task.sample.hanzi);
 let checks=0;
 await page.route("**/api/onboarding/writing",r=>r.fulfill(checks++===0?{status:503,json:{status:"unavailable",feedback:"Temporarily unavailable."}}:{json:{status:"correct",feedback:"Your meaning and structure are correct."}}));
 await page.getByTestId("writing-check").click();await expect(page.getByTestId("writing-check")).toHaveText("Try again");
 await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step","state-view:create");
 await page.getByTestId("writing-check").click();await expect(page.getByTestId("writing-check")).toHaveText("Continue");
 await page.getByTestId("writing-check").click();await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step","two-sides:teach");
});
