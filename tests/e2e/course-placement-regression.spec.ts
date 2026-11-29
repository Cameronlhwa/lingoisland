import {test,expect,type Page} from "@playwright/test";
import {initialState,LOCAL_STORAGE_KEY,stepsFor} from "../../lib/onboarding/personalized/flow";
import {makeBudgetCourse,type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import {placementFoundationIds,placementTargetIds} from "../../lib/onboarding/personalized/firstLesson/coursePlacement";
test.describe.configure({mode:"serial"});
async function setup(page:Page,tier:number,checking=true){
 await page.setViewportSize({width:390,height:844});
 const state=initialState(new Date(),"test"),a=state.answers;
 a.firstLevelVariant="control";a.goal.primary="heritage";a.interests.keys=["food"];a.level.selfReport=(["new","few_words","simple_sentences","basic_conversations","familiar_topics","complex_topics"] as const)[tier-1];
 a.experience.key=tier===1?"not_started":"under_6_months";
 a.vocabBasic={shownIds:["wo","ni"],selectedIds:[],noneKnown:true};a.vocabAdvanced={shownIds:[],selectedIds:[],noneKnown:false,skipped:true};
 a.usingPain={keys:["want_to_improve"],timing:"ongoing",upcomingText:null};a.learningPain={keys:["not_relevant"],hesitations:["dont_know_where_start"]};a.availability={minutes:"5",days:"3",session:null};
 for(const step of stepsFor(a)){if(step==="first_lesson")break;state.events[step]={completed_at:state.updatedAt};}
 await page.addInitScript(({state,key})=>{
  const existing=localStorage.getItem(key);
  if(existing)state.answers.firstLesson=JSON.parse(existing).answers.firstLesson;
  localStorage.setItem(key,JSON.stringify(state));
 },{state,key:LOCAL_STORAGE_KEY});
 await page.route("**/api/profile",r=>r.fulfill({json:{}}));
 await page.route("**/flags/**",r=>r.fulfill({json:{featureFlags:{"mini-lesson-onboarding":"test"},featureFlagPayloads:{}}}));
 await page.route("**/api/onboarding/progress**",r=>r.fulfill({json:r.request().method()==="GET"?{account:{kind:"user",firstName:"Test"},progress:null}:{status:"saved",progress:r.request().postDataJSON().state}}));
 await page.route("**/api/onboarding/abandon**",r=>r.fulfill({json:{status:"ok"}}));
 await page.route("**/api/entitlements**",r=>r.fulfill({json:{isPro:false}}));
 await page.goto("/onboarding/journey?resume=first_lesson");
 if(checking)await expect(page.getByTestId("course-placement")).toHaveAttribute("data-course-tier",String(tier));
 else await expect(page.getByTestId("lesson-intro")).toBeVisible();
}
async function probe(page:Page,tier:CourseTier,pass=true){
 for(const q of makeBudgetCourse(tier,"heritage").budget.probes){
  await expect(page.getByRole("heading",{name:"Which sentence means this?"})).toBeVisible();
  await expect(page.getByTestId("course-probe-meaning")).toHaveText(`“${q.prompt}”`);
  await expect(page.getByTestId("course-probe-continue")).toBeDisabled();
  for(const choice of q.choices)await expect(page.getByTestId(`probe-option-${choice.id}`)).toContainText(choice.hanzi);
  const id=pass?q.correct:q.choices.find(c=>c.id!==q.correct)!.id;
  await page.getByTestId(`probe-option-${id}`).click();await page.getByTestId("course-probe-continue").click();
 }
}
for(const tier of [1,2,3,4,5,6] as CourseTier[])test(`level ${tier}: familiar words promote after a successful grammar check`,async({page})=>{
 await setup(page,tier);await page.getByTestId("vocabulary-know-all").click();await page.getByTestId("course-placement-continue").click();
 await expect(page.getByTestId("course-grammar-probe")).toBeVisible();
 await probe(page,tier);
 if(tier<6){await expect(page.getByTestId("course-placement")).toHaveAttribute("data-course-tier",String(tier+1));await page.reload();await expect(page.getByTestId("course-placement")).toHaveAttribute("data-course-tier",String(tier+1));}
 else await expect(page.getByTestId("lesson-intro")).toBeVisible();
});
for(const tier of [2] as CourseTier[])test(`level ${tier}: missing foundations moves down and survives reload`,async({page})=>{
 await setup(page,tier);await page.getByTestId("vocabulary-know-none").click();await page.getByTestId("course-placement-continue").click();
 await expect(page.getByTestId("course-placement")).toHaveAttribute("data-course-tier",String(tier-1));
 await page.reload();await expect(page.getByTestId("course-placement")).toHaveAttribute("data-course-tier",String(tier-1));
});
test("known words are skipped even when grammar needs practice",async({page})=>{
 await setup(page,2);const course=makeBudgetCourse(2,"heritage");
 await page.getByTestId("vocabulary-know-all").click();await page.getByTestId("course-placement-continue").click();await probe(page,2,false);
 await expect(page.getByTestId("lesson-intro")).toBeVisible();await page.reload();await page.getByTestId("lesson-start").click();
 const known=[...placementFoundationIds(course),...placementTargetIds(course)];
 const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem("lingo_onboarding_v2")!).answers.firstLesson);
 expect(progress.vocabularyKnownIds).toEqual(expect.arrayContaining(known));
 await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-vocabulary-step","teach");
 await expect(page.getByTestId("lesson-vocabulary")).not.toContainText("Word 1 of 3");
});
test("resuming a replacement course retains its known vocabulary",async({page})=>{
 const {beginPlacement,recordWordCheck,finishGrammarProbe,placementAssessmentWords}=await import("../../lib/onboarding/personalized/firstLesson/coursePlacement");
 const {initialState}=await import("../../lib/onboarding/personalized/flow");
 const state=initialState(new Date(),"test"),course=makeBudgetCourse(2,"heritage");
 const p=finishGrammarProbe(recordWordCheck(beginPlacement(2,"heritage"),placementAssessmentWords(course).map(w=>w.id)),false);
 state.answers.firstLesson={...state.answers.firstLesson,lessonId:"older-lesson",coursePlacement:p};
 await page.addInitScript(state=>localStorage.setItem("lingo_onboarding_v2",JSON.stringify(state)),state);
 await page.route("**/api/profile",r=>r.fulfill({json:{}}));
 await setup(page,2,false);
 await expect(page.getByTestId("lesson-intro")).toBeVisible();
 await page.getByTestId("lesson-start").click();
 await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-vocabulary-step","teach");
 const vocab=page.getByTestId("lesson-vocabulary");
 await expect(vocab).not.toContainText("Word 1 of 3");
});
test("a failed higher vocabulary check does not return a learner to a mastered course",async({page})=>{
 await setup(page,4);await page.getByTestId("vocabulary-know-all").click();await page.getByTestId("course-placement-continue").click();await probe(page,4);
 await page.getByTestId("vocabulary-know-none").click();await page.getByTestId("course-placement-continue").click();
 await expect(page.getByTestId("lesson-intro")).toBeVisible();
 const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem("lingo_onboarding_v2")!).answers.firstLesson);
 expect(progress.coursePlacement.tier).toBe(5);
});

for(const tier of [1,2,3,4,5,6] as CourseTier[])test(`level ${tier}: unsure answers retain the current lesson and known words`,async({page})=>{
 await setup(page,tier);await page.getByTestId("vocabulary-know-all").click();await page.getByTestId("course-placement-continue").click();
 await expect(page.getByTestId("course-probe-continue")).toBeDisabled();
 await page.getByTestId("course-probe-unsure").click();
 await expect(page.getByText("Question 2 of 2",{exact:true})).toBeVisible();
 await page.getByTestId("course-probe-unsure").click();
 await expect(page.getByTestId("lesson-intro")).toBeVisible();
 const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem("lingo_onboarding_v2")!).answers.firstLesson);
 expect(progress.coursePlacement.tier).toBe(tier);
 expect(progress.vocabularyKnownIds.length).toBeGreaterThan(0);
});
test("sentence checks keep Continue within reach on short mobile screens at every level",async({page})=>{
 for(const tier of [1,2,3,4,5,6] as CourseTier[]){
  if(tier>1)await page.evaluate(()=>localStorage.removeItem("lingo_onboarding_v2"));
  await setup(page,tier);await page.getByTestId("vocabulary-know-all").click();await page.getByTestId("course-placement-continue").click();
  await page.setViewportSize({width:375,height:667});
  const button=page.getByTestId("course-probe-continue");
  await expect(button).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  if(tier===2||tier===6)await page.screenshot({path:`/tmp/placement-sentence-level-${tier}-mobile.png`,fullPage:true});
  if(tier===2){await page.setViewportSize({width:1440,height:900});await page.screenshot({path:"/tmp/placement-sentence-level-2-desktop.png",fullPage:true});}
 }
});
