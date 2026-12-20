import {test, expect, type Page} from "@playwright/test";
import {initialState, LOCAL_STORAGE_KEY, stepsFor} from "../../lib/onboarding/personalized/flow";
import {makeBudgetCourse, type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {grammarSteps} from "../../lib/onboarding/personalized/firstLesson/grammarSequence";
import {beginPlacement, recordWordCheck} from "../../lib/onboarding/personalized/firstLesson/coursePlacement";
import {advanceLesson} from "./helpers/firstLesson";
import AxeBuilder from "@axe-core/playwright";
test.use({permissions:["microphone"],launchOptions:{args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]}});
const levels=["new","few_words","simple_sentences","basic_conversations","familiar_topics","complex_topics"] as const;
async function confettiCount(page:Page){return Number(await page.locator("html").getAttribute("data-confetti-count")??0);}
async function setup(page:Page,tier:CourseTier,firstLevelVariant:"control"|"test"="control",known:string[]=[],checking=false,dragReply:"control"|"test"="control"){
 const state=initialState(new Date(),"test"), a=state.answers;
 a.dragReplyVariant=dragReply; a.firstLevelVariant=firstLevelVariant;a.goal.primary="heritage";a.level.selfReport=levels[tier-1];a.interests.keys=["food"];
 a.experience.key=tier===1?"not_started":"under_6_months";
 a.vocabBasic={shownIds:["wo","ni"],selectedIds:[],noneKnown:true};a.vocabAdvanced={shownIds:[],selectedIds:[],noneKnown:false,skipped:true};
 a.usingPain={keys:["want_to_improve"],timing:"ongoing",upcomingText:null};a.learningPain={keys:["not_relevant"],hesitations:["dont_know_where_start"]};a.availability={minutes:"5",days:"3",session:null};
 const lesson=makeBudgetCourse(tier,"heritage",0,a);
 const confirmed=Array.from(new Set([...lesson.budget.prerequisiteIds,...known]));
 const placement=checking?beginPlacement(tier,"heritage",{},firstLevelVariant):recordWordCheck(beginPlacement(tier,"heritage",{},firstLevelVariant),confirmed);
 a.firstLesson={...a.firstLesson,lessonId:lesson.id,coursePlacement:placement,vocabularyKnownIds:confirmed,vocabularyChecked:true};
 for(const step of stepsFor(a)){if(step==="first_lesson")break;state.events[step]={completed_at:state.updatedAt};}
 await page.addInitScript(({state,key})=>{
  let count=0;
  new MutationObserver(records=>{
   for(const record of records)for(const node of Array.from(record.addedNodes))if(node instanceof Element){
    count+=Number(node.matches("canvas[data-pronunciation-celebration]"))+node.querySelectorAll("canvas[data-pronunciation-celebration]").length;
   }
   if(document.documentElement)document.documentElement.dataset.confettiCount=String(count);
  }).observe(document,{childList:true,subtree:true});
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));
  HTMLMediaElement.prototype.play=function(){setTimeout(()=>this.dispatchEvent(new Event("ended")),10);return Promise.resolve();};
 },{state,key:LOCAL_STORAGE_KEY});
 await page.route("**/api/{tts,onboarding/tts}",r=>r.fulfill({json:{audioContent:"YXVkaW8="}}));
 await page.route("**/api/onboarding/writing",r=>{
  const body=r.request().postDataJSON();
  return r.fulfill({json:body.answer.includes("错误")?{status:"retry",feedback:"Use the required pattern and preserve the meaning."}:{status:"correct",feedback:"You expressed the intended meaning."}});
 });
 await page.route("**/flags/**",r=>r.fulfill({json:{featureFlags:{"mini-lesson-onboarding":"test","first-level-test":firstLevelVariant,"drag-and-drop-for-higher-levels":dragReply},featureFlagPayloads:{}}}));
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
 await expect.poll(()=>confettiCount(page)).toBeGreaterThan(0);
 await page.reload();await expect(page.getByTestId("lesson-complete")).toBeVisible();await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 expect((await new AxeBuilder({page}).include("#onboarding-main").withTags(["wcag2a","wcag2aa"]).analyze()).violations.map(v=>v.id)).toEqual([]);
 expect(await confettiCount(page)).toBe(0);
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
     const beforeMatching=await confettiCount(page);
     for(const [i,id] of ids.map((id,i)=>[i,id] as const)){
      await page.getByTestId(`match-tile-${id}`).click();await page.getByTestId(`match-slot-${id}`).click();matched.add(id);
      if(i<ids.length-1)expect(await confettiCount(page)).toBe(beforeMatching);
     }
     await expect.poll(()=>confettiCount(page)).toBeGreaterThan(beforeMatching);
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
   const beforeBuild=await confettiCount(page);
   await page.getByTestId("lesson-build-check").click();await expect.poll(()=>confettiCount(page)).toBeGreaterThan(beforeBuild);
   await page.getByTestId("lesson-build-continue").click();
  }else if(step.practice.kind==="writing"){
   if(step.practice.warmup) {
    const warmup=page.getByTestId("sentence-warmup");
    await expect(warmup).toBeVisible();await expect(page.getByTestId("writing-answer")).toHaveCount(0);
    await expect(warmup).not.toContainText(step.practice.warmup.sentence.meaning);
    await warmup.getByRole("button",{name:"Show English",exact:true}).click();await expect(warmup).toContainText(step.practice.warmup.sentence.meaning);
    await warmup.getByRole("button",{name:"Hide English",exact:true}).click();await expect(warmup).not.toContainText(step.practice.warmup.sentence.meaning);
    await expect(page.getByTestId("warmup-word-0")).not.toContainText(step.practice.warmup.answers[0].pinyin);
    await warmup.getByRole("button",{name:"Show pinyin",exact:true}).click();await expect(page.getByTestId("warmup-word-0")).toContainText(step.practice.warmup.answers[0].pinyin);
    await warmup.getByRole("button",{name:"Hide pinyin",exact:true}).click();
    await expect(page.getByTestId("warmup-check")).toBeDisabled();
    for(const i of [1,0,...Array.from({length:Math.max(0,step.practice.warmup.answers.length-2)},(_,i)=>i+2)])await page.getByTestId(`warmup-word-${i}`).click();
    await page.getByTestId("warmup-check").click();await expect(warmup).toContainText("Not quite.");
    await expect(page.getByTestId("warmup-speaking")).toHaveCount(0);
    for(let i=0;i<step.practice.warmup.answers.length;i++)await page.getByTestId(`warmup-slot-${i}`).click();
    await page.getByTestId("warmup-word-0").dragTo(page.getByTestId("warmup-slot-0"));
    await page.reload();await expect(page.getByTestId("warmup-slot-0")).toHaveText(step.practice.warmup.answers[0].hanzi);
    for(let i=1;i<step.practice.warmup.answers.length;i++)await page.getByTestId(`warmup-word-${i}`).click();
    await page.screenshot({path:"/tmp/lingo-warmup/filled-sentence-mobile.png",fullPage:true});
    const beforeWarmup=await confettiCount(page);
    await page.getByTestId("warmup-check").click();
    await expect.poll(()=>confettiCount(page)).toBeGreaterThan(beforeWarmup);
    await expect(page.locator("canvas[data-pronunciation-celebration]").last()).toBeVisible();
    await page.waitForTimeout(120);
    await page.screenshot({path:"/tmp/lingo-confetti/warmup-success-mobile.png",fullPage:true});
    await expect(warmup).toContainText(step.practice.warmup.sentence.hanzi);
    await page.reload();await expect(page.getByTestId("warmup-speaking")).toBeVisible();
    expect(await confettiCount(page)).toBe(0);
    await expect(warmup).not.toContainText(step.practice.warmup.sentence.meaning);
    await expect(warmup).not.toContainText(step.practice.warmup.sentence.pinyin);
    await warmup.getByRole("button",{name:"Show English",exact:true}).click();await expect(warmup).toContainText(step.practice.warmup.sentence.meaning);
    await warmup.getByRole("button",{name:"Show pinyin",exact:true}).click();await expect(warmup).toContainText(step.practice.warmup.sentence.pinyin);
    await expect(page.getByTestId("writing-answer")).toHaveCount(0);
    await page.screenshot({path:"/tmp/lingo-warmup/say-it-mobile.png",fullPage:true});
    const speakingSentence=step.practice.warmup.sentence;
    const targets:string[]=[];let scores=0;
    await page.route("**/api/onboarding/pronunciation",route=>{
     targets.push(route.request().postDataBuffer()!.toString());scores++;
     return route.fulfill({json:scores===1?{status:"unavailable"}:{status:"ok",overall:scores===2?65:94,feedback:scores===2?"close":"great",characters:Array.from(speakingSentence.hanzi.replace(/[^\u3400-\u9fff]/g,"")).map(hanzi=>({hanzi,pinyin:"",score:scores===2?65:94,targetTone:null}))}});
    });
    await page.evaluate(()=>{
     const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
     (window as Window & {__restoreMicrophone?:()=>void}).__restoreMicrophone=()=>{navigator.mediaDevices.getUserMedia=original;};
     navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException("Denied","NotAllowedError"));
    });
    await page.getByTestId("warmup-speaking").getByRole("button",{name:"Tap to record",exact:true}).click();
    await expect(page.getByTestId("warmup-speaking").getByRole("alert")).toContainText("microphone access");
    await expect(page.getByTestId("warmup-skip-speaking")).toBeEnabled();
    await expect(page.getByTestId("warmup-pronunciation-result")).toHaveCount(0);
    expect(targets).toHaveLength(0);
    await page.evaluate(()=>(window as Window & {__restoreMicrophone?:()=>void}).__restoreMicrophone?.());
    for(let attempt=0;attempt<3;attempt++) {
     await page.getByTestId("warmup-speaking").getByRole("button",{name:"Tap to record",exact:true}).click();
     await expect(page.getByRole("button",{name:"Stop recording",exact:true})).toBeVisible();
     await page.waitForTimeout(1100);await page.getByRole("button",{name:"Stop recording",exact:true}).click();
     if(attempt===0){await expect(page.getByTestId("warmup-speaking").getByRole("alert")).toContainText("wasn’t graded");await expect(page.getByTestId("warmup-pronunciation-result")).toHaveCount(0);}
     else {
      await expect(page.getByTestId("warmup-pronunciation-result")).toBeVisible();
      await expect(page.getByTestId("warmup-pronunciation-result")).toContainText(attempt===1?"65":"94");
      if(attempt===1)await page.getByTestId("warmup-pronunciation-result").getByRole("button",{name:/try again|retry|record again/i}).click();
     }
    }
    expect(targets).toHaveLength(3);for(const target of targets)expect(target).toContain(speakingSentence.hanzi.replace(/[，。！？、\s]/g,""));
    await page.screenshot({path:"/tmp/lingo-record-warmup/graded-mobile.png",fullPage:true});
    await page.getByRole("button",{name:"See results",exact:true}).click();
    await page.getByRole("button",{name:"Continue",exact:true}).click();
    await page.reload();await expect(page.getByTestId("writing-answer")).toBeVisible();
    await expect(warmup).toHaveCount(0);
   }
   const task = page.getByTestId("writing-task");
   await expect(task).toContainText(step.practice.task!.title);

   await expect(page.getByRole("heading",{name:"Your turn with Huahua",exact:true})).toBeVisible();
   await expect(page.getByRole("heading",{name:"Put it into practice.",exact:true})).toHaveClass(/sr-only/);
   await expect(task.getByRole("img",{name:"Huahua",exact:true})).toBeVisible();
   if(step.practice.task!.combineFacts){for(const fact of step.practice.task!.combineFacts)await expect(task).toContainText(fact.hanzi);}else await expect(task).toContainText(step.practice.task!.question!.hanzi);
   await expect(task).toContainText(step.practice.task!.instruction!);
   await expect(task).not.toContainText(step.practice.task!.question!.meaning);
   await task.getByRole("button",{name:"Show pinyin",exact:true}).click();
   if(step.practice.task!.combineFacts){for(const fact of step.practice.task!.combineFacts)await expect(task).toContainText(fact.pinyin);}else await expect(task).toContainText(step.practice.task!.question!.pinyin);
   await task.getByRole("button",{name:"Hide pinyin",exact:true}).click();
   await task.getByRole("button",{name:"Show meaning",exact:true}).click();
   if(step.practice.task!.combineFacts){for(const fact of step.practice.task!.combineFacts)await expect(task).toContainText(fact.meaning);}else await expect(task).toContainText(step.practice.task!.question!.meaning);
   await task.getByRole("button",{name:"Hide meaning",exact:true}).click();
   await task.getByRole("button",{name:"Listen",exact:true}).click();
   const wordBank=page.getByRole("region",{name:"Words you might need",exact:true});
   await expect(wordBank).toBeVisible();
   expect((await wordBank.boundingBox())!.y).toBeGreaterThan((await page.getByTestId("writing-answer").boundingBox())!.y);
   if(!step.practice.completion) {
    const input = await page.getByTestId("writing-answer").boundingBox();
    expect(input!.height).toBeLessThanOrEqual(110);
   }
   if(tier===4 || (tier===6 && step.id==="state-view:create")) await page.screenshot({path:`/tmp/lingo-chinese-writing/level-${tier}-view-mobile.png`,fullPage:true});
   await expect(task.getByRole("button")).toHaveCount(3);
   await expect(page.getByRole("region",{name:"Conversation practice"})).toHaveCount(0);
   for(const word of step.practice.task!.words!) await expect(page.getByLabel("Words to use")).toContainText(word.meaning);
   if(tier===6 && step.id==="two-sides:create") {
    await expect(task).toContainText("你能说说两个方面吗？");
    expect(Array.from(step.practice.task!.question!.hanzi).length).toBeLessThanOrEqual(15);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const button = await page.getByTestId("writing-check").boundingBox();
    const input = await page.getByTestId("writing-answer").boundingBox();
    expect(button!.y).toBeGreaterThan(input!.y + input!.height);
    await page.screenshot({path:"/tmp/lingo-chinese-writing/level-6-two-sides-mobile.png",fullPage:true});
   }
   await expect(page.getByTestId("writing-check")).toBeDisabled();
   await page.getByTestId("writing-answer").fill("错误答案");await page.getByTestId("writing-check").click();
   await expect(page.getByTestId("writing-hint")).toBeVisible();await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step",step.id);
   const sample=step.practice.sample.hanzi, frame=step.practice.completion;
   const answer=frame?sample.slice(frame.prefix.length,frame.suffix?-frame.suffix.length:undefined):sample;
   await page.getByTestId("writing-answer").fill(answer);await page.reload();
   await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step",step.id);await expect(page.getByTestId("writing-answer")).toHaveValue(answer);
   const beforeWriting=await confettiCount(page);
   await page.getByTestId("writing-check").click();await expect(page.getByTestId("writing-check")).toHaveText("Continue");
   await expect.poll(()=>confettiCount(page)).toBeGreaterThan(beforeWriting);
   await page.getByTestId("writing-check").click();
  }
 }
 await expect(page.getByTestId("chat-message-count")).toHaveText("Message 1 of 2");
 await expect(page.getByTestId("lesson-chat-skip-speak")).toBeDisabled();
 await page.getByTestId(`lesson-choice-${lesson.chat.choices.find(c=>c.id!==lesson.chat.expectedChoiceId)!.id}`).click();await page.getByTestId("lesson-chat-skip-speak").click();
 await expect(page.getByText("Delivered",{exact:true})).toHaveCount(0);
 await page.getByTestId(`lesson-choice-${lesson.chat.expectedChoiceId}`).click();const beforeChat=await confettiCount(page);await page.getByTestId("lesson-chat-skip-speak").click();
 await expect.poll(()=>confettiCount(page)).toBeGreaterThan(beforeChat);
 await page.reload();await expect(page.getByText("Delivered",{exact:true})).toBeVisible();await expect(page.getByTestId("lesson-complete")).toHaveCount(0);
 await page.getByTestId("lesson-chat-finish").click();await expect(page.getByTestId("chat-message-count")).toHaveText("Message 2 of 2");
 await expect(page.getByTestId("chat-first-message")).toBeVisible();await expect(page.getByTestId("chat-question")).toContainText(lesson.curriculum!.followUp!.huahua.hanzi);
 const second=lesson.curriculum!.followUp!;
 await page.getByTestId(`lesson-choice-${second.choices.find(c=>c.id!==second.expectedChoiceId)!.id}`).click();await page.getByTestId("lesson-chat-skip-speak").click();
 await expect(page.getByTestId("lesson-complete")).toHaveCount(0);await expect(page.getByText("Delivered",{exact:true})).toHaveCount(0);
 await page.getByTestId(`lesson-choice-${second.expectedChoiceId}`).click();const beforeSecondChat=await confettiCount(page);await page.getByTestId("lesson-chat-skip-speak").click();
 await expect.poll(()=>confettiCount(page)).toBeGreaterThan(beforeSecondChat);
 await page.getByTestId("lesson-chat-finish").click();
 await expect(page.getByTestId("lesson-complete")).toBeVisible();await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 if(tier===4||tier===6)await page.screenshot({path:`/tmp/lingo-staged/level-${tier}-complete.png`,fullPage:true});
});
test("upper-level familiarity check shows only learning items and never demotes for unfamiliar topic words",async({page})=>{
 const lesson=await setup(page,5,"control",[],true);
 await expect(page.locator('[data-testid^="known-word-"]')).toHaveCount(lesson.match.length);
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
 const task=lesson.curriculum!.blocks![0].practice;if(task.kind!=="writing")throw Error("Expected typed task");
 if(task.warmup){
  for(let i=0;i<task.warmup.answers.length;i++)await page.getByTestId(`warmup-word-${i}`).click();
  await page.getByTestId("warmup-check").click();
  await page.getByTestId("warmup-skip-speaking").click();
 }
 await page.getByRole("button",{name:"Show hint",exact:true}).click();await expect(page.getByTestId("writing-hint")).toBeVisible();
 await page.getByTestId("writing-answer").fill(task.sample.hanzi);
 let checks=0;
 await page.route("**/api/onboarding/writing",r=>r.fulfill(checks++===0?{status:503,json:{status:"unavailable",feedback:"Temporarily unavailable."}}:{json:{status:"correct",feedback:"Your meaning and structure are correct."}}));
 await page.getByTestId("writing-check").click();await expect(page.getByTestId("writing-check")).toHaveText("Try again");
 await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step","state-view:create");
 await page.getByTestId("writing-check").click();await expect(page.getByTestId("writing-check")).toHaveText("Continue");
 await page.getByTestId("writing-check").click();await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step","two-sides:teach");
});

for(const tier of [4,5,6] as CourseTier[])test(`drag reply test level ${tier}: replaces every typed question and finishes after reload`,async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await setup(page,tier,"control",[],false,"test");
 let gradingRequests=0;
 await page.route("**/api/onboarding/writing",route=>{gradingRequests++;return route.abort();});
 await advanceLesson(page,"complete");
 await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 expect(gradingRequests).toBe(0);
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).answers,LOCAL_STORAGE_KEY);
 expect(saved.dragReplyVariant).toBe("test");
 expect(Object.keys(saved.firstLesson.writingResponses).filter(key=>key.endsWith(":drag"))).toHaveLength(tier===4?1:2);
 await page.reload();await expect(page.getByTestId("lesson-complete")).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

for(const tier of [4,5,6] as const)test(`level ${tier}: compound drag replies support tapping, dragging, alternate ideas and reload`,async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 const lesson=await setup(page,tier,"control",[],false,"test");
 const steps=grammarSteps(lesson.curriculum!);
 const step=steps.find(s=>s.kind!=="teach"&&s.practice.kind==="writing")!;
 await page.addInitScript(({key,id})=>{
  if(localStorage.getItem("compound-test-seeded"))return;
  localStorage.setItem("compound-test-seeded","1");
  const state=JSON.parse(localStorage.getItem(key)!);
  state.answers.firstLesson.phase="frame";
  state.answers.firstLesson.grammarStepId=id;
  state.answers.firstLesson.writingResponses={[`${id}:warmup`]:"ready"};
  localStorage.setItem(key,JSON.stringify(state));
 },{key:LOCAL_STORAGE_KEY,id:step.id});
 await page.reload();
 const reply=page.getByTestId("drag-reply");await expect(reply).toBeVisible();
 const count=await reply.locator('[data-testid^="drag-reply-word-"]').count();
 expect(count).toBeGreaterThanOrEqual(2);expect(count).toBeLessThanOrEqual(5);
 if(tier===5){
  await expect(page.getByTestId("drag-reply-word-0")).toHaveText("除了春节以外");
  await expect(page.getByTestId("drag-reply-word-1")).toHaveText("我还");
  await reply.getByRole("button",{name:"Swap the two ideas",exact:true}).click();
  await expect(page.getByTestId("drag-reply-word-0")).toHaveText("除了中秋节以外");
 }
 await page.getByTestId("drag-reply-word-0").dragTo(page.getByTestId("drag-reply-answer"));
 await page.reload();await expect(page.getByTestId("drag-reply-selected-0")).toBeVisible();
 if(tier===5)await expect(page.getByTestId("drag-reply-selected-0")).toHaveText("除了中秋节以外");
 for(let i=1;i<count;i++)await page.getByTestId(`drag-reply-word-${i}`).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 if(tier===5)await page.screenshot({path:"/tmp/onboarding_compound_phrases_mobile.png",fullPage:true});
 await page.getByTestId("drag-reply-check").click();
 await expect(page.getByTestId("drag-reply-check")).toHaveText("Continue");
});
