import {test,expect,type Page} from "@playwright/test";
import {initialState,LOCAL_STORAGE_KEY,stepsFor} from "../../lib/onboarding/personalized/flow";
import {mockMiniLessonFlag} from "./helpers/onboardingExperiment";
async function setup(page:Page,flag:unknown="control"){
 await page.route(/posthog\.com/,route=>route.abort());
 await mockMiniLessonFlag(page,flag);
 await page.route("**/api/onboarding/progress**",route=>route.fulfill({json:route.request().method()==="GET"?{account:{kind:"guest"},progress:null}:{status:"saved",progress:route.request().postDataJSON().state}}));
 await page.route("**/api/onboarding/abandon**",route=>route.fulfill({json:{status:"ok"}}));
 await page.route("**/api/entitlements**",route=>route.fulfill({json:{isPro:false}}));
 await page.addInitScript(()=>{window.__lingoAnalyticsSpy=true;});
}
async function toLevel(page:Page, simple = false){
 await page.goto("/onboarding/journey");
 await page.getByTestId("goal-work").click();await page.getByTestId("continue").click();
 await page.getByTestId("interest-meetings").click();await page.getByTestId("continue").click();
 await page.getByTestId("level-few_words").click();
 if (!simple) await page.getByTestId("continue").click();
}
for(const flag of ["control",false,true,"missing","unexpected"])test(`flag ${flag}: production is default`,async({page})=>{
 await setup(page,flag);await toLevel(page);
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-step","experience");
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant","control");
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("lingo_onboarding_v2")!));
 expect(saved.answers.onboardingVariant).toBe("control");
 const events=await page.evaluate(()=>window.__lingoAnalyticsEvents);expect(events?.some(e=>e.properties.onboarding_variant==="control")).toBe(true);
 expect(events?.some(e=>e.properties["$feature/mini-lesson-onboarding"]==="control")).toBe(flag==="control");
 expect(events?.some(e=>"starting_point_variant" in e.properties)).toBe(false);
});
test("test selects vocabulary screens and a refreshed page obeys the current flag",async({page})=>{
 await setup(page,"test");await toLevel(page);
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-step","vocab_basic");
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant","test");
 await mockMiniLessonFlag(page,"control");
 // A refresh must obey the current flag, even if test progress is retained.
 await page.reload();
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant","control");
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-step","experience");
});
test("blocked flags use control without hanging onboarding",async({page})=>{
 await setup(page);await page.route("**/flags/**",route=>route.abort());
 await page.goto("/onboarding/journey");
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant","control",{timeout:10000});
});
test("control goes to the roadmap and commitment without standalone pronunciation or mini-lesson",async({page})=>{
 await setup(page,"control");
 const state=initialState(new Date(),"test"),a=state.answers;
 a.goal.primary="work";a.interests.keys=["meetings"];a.level.selfReport="new";
 a.usingPain={keys:["want_to_improve"],timing:"ongoing",upcomingText:null};a.learningPain={keys:[],hesitations:["dont_know_where_start"]};
 a.availability={minutes:"10",days:"5",session:null};
 for(const step of ["goal","interests","level","using_pain","timing","learning_pain","reviews"] as const)state.events[step]={completed_at:state.updatedAt};
 await page.addInitScript(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:LOCAL_STORAGE_KEY,state});
 await page.goto("/onboarding/journey?resume=first_lesson");
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-step","reflect",{timeout:12000});
 await expect(page.getByTestId("pronunciation-skip")).toHaveCount(0);
 await expect(page.getByTestId("reflect-confirm").filter({visible:true})).toBeVisible({timeout:20000});
 await expect(page.getByTestId("reflect-confirm").filter({visible:true})).toHaveText("I’m ready to get there");
 await page.getByTestId("reflect-confirm").filter({visible:true}).click();
 await expect(page.getByRole("heading",{name:"Ready to begin your Mandarin journey?"})).toBeVisible();
 await expect(page.getByTestId("first-lesson")).toHaveCount(0);
});

test("late test response cannot switch an already opened control questionnaire",async({page})=>{
 await setup(page);
 let delivered=false;
 let release!:()=>void;
 const visible=new Promise<void>(resolve=>{release=resolve});
 await page.route("**/flags/**",async route=>{await visible;try{await route.fulfill({json:{featureFlags:{"mini-lesson-onboarding":"test"},featureFlagPayloads:{}}});}finally{delivered=true;}});
 await page.goto("/onboarding/journey");
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant","control",{timeout:10000});
 release();
 await expect.poll(()=>delivered,{timeout:10000}).toBe(true);
 await page.getByTestId("goal-work").click();await page.getByTestId("continue").click();
 await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant","control");
});

for (const [width, arm] of [[390, "test"], [1280, "control"]] as const) {
  test(`onboarding opens without flashing the old beach or stretching the card at ${width}px`, async ({page}) => {
    await page.setViewportSize({ width, height: 844 });
    await setup(page, arm);
    let release!: () => void;
    const waiting = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/onboarding/progress**", async route => {
      if (route.request().method() === "GET") await waiting;
      await route.fallback();
    });
    await page.addInitScript(() => {
      const frames: { beach: boolean; width: number }[] = [];
      Object.assign(window, { onboardingFrames: frames });
      const sample = () => {
        const main = document.getElementById("onboarding-main");
        frames.push({
          beach: !!document.querySelector(".hsk-onboarding-bg"),
          width: main?.getBoundingClientRect().width ?? 0,
        });
        if (frames.length < 1500) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const progress = page.waitForRequest(r => r.url().includes("/api/onboarding/progress") && r.method() === "GET");
    await page.goto("/onboarding/journey", { waitUntil: "domcontentloaded" });
    await progress;
    try {
      await expect(page.getByText("Loading your plan…")).toBeVisible();
      await expect(page.locator(".hsk-onboarding-bg")).toHaveCount(0);
      if (process.env.ISLAND_REVIEW_DIR) await page.screenshot({path: process.env.ISLAND_REVIEW_DIR + "/loading-" + width + ".png"});
    } finally { release(); }
    await expect(page.getByTestId("goal-work")).toBeVisible();
    await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-onboarding-variant", arm);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const frames = await page.evaluate(() => (window as Window & typeof globalThis & {
      onboardingFrames: {beach: boolean; width: number}[];
    }).onboardingFrames);
    expect(frames.some(frame => frame.beach)).toBe(false);
    const widths = frames.map(f => f.width).filter(Boolean);
    expect(widths.length).toBeGreaterThan(0);
    expect(widths.every(value => Math.abs(value - width) <= 1)).toBe(true);
    const question = await page.getByTestId("onboarding-step").boundingBox();
    expect(question!.width).toBeLessThanOrEqual(630);
    expect(question!.x + question!.width / 2).toBeCloseTo(width / 2, 0);
    if (process.env.ISLAND_REVIEW_DIR) await page.screenshot({path: process.env.ISLAND_REVIEW_DIR + "/ready-" + width + ".png"});
  });
}

for (const [questions, mini] of [
  ["test", "control"], ["test", "test"], ["control", "test"], [true, "control"],
] as const) {
  test(`questions ${questions} are independent of mini-lesson ${mini}`, async ({ page }) => {
    const simple = questions === "test";
    const flag = "simpler-onboarding-questions";
    await page.setViewportSize({width: mini === "test" ? 390 : 1280, height: 844});
    await setup(page, mini);
    await page.route("**/flags/**", route => route.fulfill({json: {
      featureFlags: { [flag]: questions, "mini-lesson-onboarding": mini },
      featureFlagPayloads: {},
    }}));
    await page.goto("/onboarding/journey");
    await expect(page.getByTestId("goal-work")).toHaveText(simple ? "Work" : /Work or business/);
    await expect(page.getByRole("heading", {name: simple ? "Why learn Mandarin?" : "Why do you want to learn Mandarin?"})).toBeVisible();
    await page.getByTestId("goal-work").click();
    await page.getByTestId("continue").click();
    await page.getByTestId("interest-meetings").click();
    await page.getByTestId("continue").click();
    await expect(page.getByTestId("level-few_words")).toContainText("你好");
    await expect(page.getByTestId("continue")).toHaveCount(simple ? 0 : 1);
    await page.getByTestId("level-few_words").click();
    if (!simple) await page.getByTestId("continue").click();
    await expect(page.getByTestId("onboarding-step")).toHaveAttribute("data-step", mini === "test" ? "vocab_basic" : "experience");
    const events = await page.evaluate(() => window.__lingoAnalyticsEvents);
    const goal = events?.find(e => e.event === "onboarding_goal_selected");
    expect(goal).toBeDefined();
    expect(goal?.properties[`$feature/${flag}`]).toBe(questions === true ? undefined : questions);
  });
}

test("simpler questions keep schedule conversion and goal answers intact", async ({page}) => {
  await setup(page);
  await page.route("**/flags/**", route => route.fulfill({json:{
    featureFlags: {"simpler-onboarding-questions":"test","mini-lesson-onboarding":"control"},
    featureFlagPayloads: {},
  }}));
  await toLevel(page, true);
  for (const id of ["experience-on_and_off", "pain-stay_quiet", "timing-ongoing", "learning-pain-forget_words"]) {
    await expect(page.getByTestId(id)).toBeVisible();
    const single = id.startsWith("experience-") || id.startsWith("timing-");
    await expect(page.getByTestId("continue")).toHaveCount(single ? 0 : 1);
    await page.getByTestId(id).click();
    if (!single) await page.getByTestId("continue").click();
  }
  await page.getByTestId("social-proof-continue").click();
  await page.getByTestId("minutes-10").click();
  await page.getByTestId("days-5").click();
  await page.getByTestId("continue").click();
  const conversions = await page.evaluate(() => window.__lingoAnalyticsEvents?.filter(e => e.event === "onboarding_availability_selected"));
  expect(conversions).toHaveLength(1);
  expect(conversions?.[0].properties["$feature/simpler-onboarding-questions"]).toBe("test");
  const answers = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).answers, LOCAL_STORAGE_KEY);
  expect(answers.goal.primary).toBe("work");
  expect(answers.level.selfReport).toBe("few_words");
  expect(answers.experience.key).toBe("on_and_off");
  expect(answers.usingPain.timing).toBe("ongoing");
  expect(answers.availability).toMatchObject({ minutes: "10", days: "5" });
});
