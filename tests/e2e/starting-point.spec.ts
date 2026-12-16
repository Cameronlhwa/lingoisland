import {test,expect,type Page} from "@playwright/test";
import {initialState,LOCAL_STORAGE_KEY,stepsFor} from "../../lib/onboarding/personalized/flow";
import {makeBudgetCourse,type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {beginPlacement,recordWordCheck} from "../../lib/onboarding/personalized/firstLesson/coursePlacement";
import {advanceLesson} from "./helpers/firstLesson";
const levels=["new","few_words","simple_sentences","basic_conversations","familiar_topics","complex_topics"] as const;
async function setup(page:Page,tier:CourseTier,firstLevelVariant:"control"|"test"="control",known:string[]=[],checking=false,dragReply:"control"|"test"="control",skip:"control"|"test"="control"){
 const state=initialState(new Date(),"test"), a=state.answers;
 a.dragReplyVariant=dragReply; a.firstLevelVariant=firstLevelVariant;a.goal.primary="heritage";a.level.selfReport=levels[tier-1];a.interests.keys=["food"];
 a.experience.key=tier===1?"not_started":"under_6_months";
 a.vocabBasic={shownIds:["wo","ni"],selectedIds:[],noneKnown:true};a.vocabAdvanced={shownIds:[],selectedIds:[],noneKnown:false,skipped:true};
 a.usingPain={keys:["want_to_improve"],timing:"ongoing",upcomingText:null};a.learningPain={keys:["not_relevant"],hesitations:["dont_know_where_start"]};a.availability={minutes:"5",days:"3",session:null};
 const lesson=makeBudgetCourse(tier,"heritage",0,a);
 const confirmed=Array.from(new Set([...lesson.budget.prerequisiteIds,...known]));
 const placement=checking?beginPlacement(tier,"heritage",{},firstLevelVariant):recordWordCheck(beginPlacement(tier,"heritage",{},firstLevelVariant),confirmed);
 // Start before either placement or lesson initialization.
 a.firstLesson={...a.firstLesson};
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
 await page.route("**/flags/**",r=>r.fulfill({json:{featureFlags:{"mini-lesson-onboarding":"test","first-level-test":firstLevelVariant,"drag-and-drop-for-higher-levels":dragReply,"onboarding-skip-starting-point":skip},featureFlagPayloads:{}}}));
 await page.route("**/api/onboarding/progress**",r=>r.fulfill({json:r.request().method()==="GET"?{account:{kind:"user",firstName:"Test"},progress:null}:{status:"saved",progress:r.request().postDataJSON().state}}));
 await page.route("**/api/onboarding/abandon**",r=>r.fulfill({json:{status:"ok"}}));
 await page.route("**/api/entitlements**",r=>r.fulfill({json:{isPro:false}}));
 await page.goto("/onboarding/journey?resume=first_lesson",{waitUntil:"domcontentloaded"});
 await expect(page.getByTestId(skip==="control"?"course-placement":"lesson-intro")).toBeVisible({timeout:60000});
 return lesson;
}
for(const tier of [1,2,3,4,5,6] as CourseTier[])test(`skip starting point: level ${tier} opens directly and persists`,async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
 await setup(page,tier,"control",[],false,"test","test");
 await expect(page.getByTestId("course-placement")).toHaveCount(0);
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).answers.firstLesson.startingPointVariant,LOCAL_STORAGE_KEY)).toBe("test");
 await page.reload();await expect(page.getByTestId("lesson-intro")).toBeVisible();
 await expect(page.getByTestId("course-placement")).toHaveCount(0);await advanceLesson(page,"complete");
 await expect(page.getByTestId("lesson-xp")).toHaveText("50 / 50 XP");
 await page.reload();
 await expect(page.getByTestId("lesson-complete")).toBeVisible();
 expect(errors).toEqual([]);
});
test("control retains starting point",async({page})=>{
 await setup(page,3,"control",[],false,"test","control");
 await expect(page.getByTestId("course-placement")).toBeVisible();
});
