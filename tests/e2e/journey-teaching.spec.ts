import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { verifyLessonAdvance } from "../../lib/journey/teaching/assessment";
import { lesson } from "../journey/fixtures";
import { createHash } from "node:crypto";
import { compileJourneyLesson, selectObjective, type JourneyLesson } from "../../lib/journey/teaching/curriculum";

// A decodable local fixture prevents a browser decode error racing the ended event.
const testAudio = readFileSync("public/onboarding/fairy-dust.mp3").toString("base64");
const writingLesson = compileJourneyLesson("island", "SaaS Basics — SaaS", selectObjective("B1", 1), {
  hanzi: "还是 / 或者", pinyin: "háishi / huòzhě", english: "or", pattern: "A 还是 B / A 或者 B",
  whenToUse: "Use 还是 to ask a choice question and 或者 to describe alternatives.",
  examples: [
    { tier: "warmup", hanzi: "你想按月订阅还是按年订阅？", pinyin: "nǐ xiǎng àn yuè dìngyuè háishi àn nián dìngyuè", english: "Would you like a monthly or annual subscription?" },
    { tier: "target", hanzi: "你可以按月订阅或者按年订阅。", pinyin: "nǐ kěyǐ àn yuè dìngyuè huòzhě àn nián dìngyuè", english: "You can subscribe monthly or annually." },
  ],
}, [{ id: "subscribe", hanzi: "订阅", pinyin: "dìngyuè", english: "subscribe" }]);
import { lessonStepIds, updateLessonProgress, type LessonProgress } from "../../lib/journey/teaching/curriculum";
import { grammarSteps } from "../../lib/journey/teaching/grammarSequence";

// Render the actual player without bypassing authentication on a production route.
// This temporary route exists only during this browser suite and is removed afterward.
const fixturePath = "app/journey-teaching-browser-test";
test.describe.configure({ mode: "default" });
test.beforeEach(async({page,baseURL})=>{
  page.setDefaultTimeout(10000);
  await page.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(!baseURL || u.origin!==new URL(baseURL).origin) return r.abort();
    if(u.pathname.startsWith("/api/")||u.pathname.startsWith("/local-analytics/"))return r.fulfill({json:{}});
    return r.continue();
  });
});
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });
test.beforeAll(() => {
  mkdirSync(fixturePath, { recursive: true });
  writeFileSync(`${fixturePath}/layout.tsx`, 'import JourneyCelebrations from "@/components/journey/JourneyCelebrations"; export default function Layout({children}: {children: React.ReactNode}) { return <><JourneyCelebrations/>{children}</>; }');
  mkdirSync(`${fixturePath}/[id]`, { recursive: true });
  mkdirSync(`${fixturePath}/[id]/preparing`, { recursive: true });
  mkdirSync(`${fixturePath}/build`, { recursive: true });
  mkdirSync(`${fixturePath}/[id]/words`, { recursive: true });
  writeFileSync(`${fixturePath}/[id]/words/page.tsx`, `"use client";
import Island from "@/app/app/topic-islands/[id]/page";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CharacterSetProvider } from "@/contexts/CharacterSetContext";
import { GlossaryProvider } from "@/contexts/GlossaryContext";
export default function IslandFixture(){
 return <LanguageProvider><CharacterSetProvider><GlossaryProvider><Island/></GlossaryProvider></CharacterSetProvider></LanguageProvider>
}`);
  writeFileSync(`${fixturePath}/build/page.tsx`, `"use client";
import { useState } from "react";
import { BuildActivity } from "@/components/Onboarding/personalized/firstLesson/BuildActivity";
import { BuildSentence } from "@/components/Onboarding/personalized/firstLesson/LessonActivities";
const prompt = { prompt: "Build the sentence", chunks: [{ id: "hua1", label: "华" }, { id: "hua2", label: "华" }, { id: "can", label: "能看" }, { id: "market", label: "股市" }], order: ["hua1", "hua2", "can", "market"], result: { id: "result", hanzi: "华华能看股市。", pinyin: "", meaning: "Huahua can watch the market." } };
export default function BuildHarness() {
 const [done, setDone] = useState(false);
 const legacy = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("legacy");
 if(done) return <p>Build complete</p>;
 return legacy ? <BuildActivity prompt={prompt} onComplete={() => setDone(true)} /> : <BuildSentence prompt={prompt} onComplete={() => setDone(true)} onMistake={() => {}} onUnavailable={() => {}} />;
}`);

  writeFileSync(`${fixturePath}/[id]/page.tsx`, 'export { default } from "@/app/app/topic-islands/[id]/learn/page";\n');
  writeFileSync(`${fixturePath}/[id]/preparing/page.tsx`, 'export { default } from "@/app/app/topic-islands/[id]/learn/preparing/page";\n');
  writeFileSync(`${fixturePath}/page.tsx`, 'export { default } from "@/tests/e2e/helpers/JourneyTeachingHarness";\n');
});
test.afterAll(() => {
  rmSync(fixturePath, { recursive: true, force: true });
  rmSync(".next/types/app/journey-teaching-browser-test", { recursive: true, force: true });
});

async function setup(page: Page, initial: LessonProgress = { stepId: "vocabulary" }, failFirstSave = false, saveDelayMs = 0, content: JourneyLesson = lesson) {
  let progress = initial, revision = 0, saves = 0;
  let writingApproval: { stepId: string; answerHash: string } | null = null;
  await page.route("**/api/tts", route => route.fulfill({json:{audioContent:testAudio}}));
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { const audio=this; setTimeout(()=>audio.dispatchEvent(new Event("ended")),20);return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      cancel() {}, speak(utterance: SpeechSynthesisUtterance) { setTimeout(() => utterance.onend?.(new Event("end") as SpeechSynthesisEvent), 20); },
    } });
  });
  await page.route("**/api/profile", route => route.fulfill({ json: {} }));
  await page.route("**/api/journey-teaching-fixture", route => route.fulfill({ json: { lesson: content, progress, revision } }));
  await page.route("**/api/topic-islands/island/lesson-progress", async route => {
    const body = route.request().postDataJSON(); saves++;
    if (saveDelayMs) await new Promise(resolve => setTimeout(resolve, saveDelayMs));
    if (failFirstSave && saves === 1) return route.fulfill({ status: 503, json: { error: "Could not save progress" } });
    expect(body.revision).toBe(revision);
    const next = updateLessonProgress(content, progress, body.progress);
    verifyLessonAdvance(content, progress, next, body.evidence, writingApproval);
    progress = next; revision++;
    return route.fulfill({ json: { progress, revision } });
  });
  await page.route("**/api/topic-islands/island/lesson-writing", route => {
    const body = route.request().postDataJSON();
    expect(body.stepId).toBe(progress.stepId);
    writingApproval = { stepId: body.stepId, answerHash: createHash("sha256").update(body.answer).digest("hex") };
    return route.fulfill({ json: { status: "correct", feedback: "Good use of a choice question." } });
  });
  await page.route("**/api/learn-chat", route => {
    expect(route.request().postDataJSON().lessonIslandId).toBe("island");
    return route.fulfill({ json: { message: "你好，你想要什么？" } });
  });
  await expect(async () => {
    await page.goto("/journey-teaching-browser-test");
    await expect(page.getByTestId("journey-mini-lesson")).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 60000, intervals: [500, 1000] });
  return () => progress;
}

test("journey teaching resumes, teaches and checks grammar, then completes listening and conversation", async ({ page }) => {
  test.setTimeout(120000);
  const progress = await setup(page);
  await page.getByTestId("vocabulary-skip-word").click();
  await expect(page.getByText("美式", { exact: true })).toBeVisible();
  await page.getByTestId("vocabulary-skip-word").click();
  await expect(page.getByTestId("grammar-teaching")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("grammar-teaching")).toBeVisible();
  await page.getByTestId("grammar-continue").click();
  for (const step of grammarSteps(lesson.curriculum).filter(step => step.kind !== "teach")) {
    if (step.practice.kind !== "build") throw new Error("Expected a sentence check");
    await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step", step.id);
    for (const id of step.practice.build.order) await page.getByTestId(`build-chunk-${id}`).click();
    await page.getByTestId("lesson-build-check").click();
    await page.getByTestId("lesson-build-continue").click();
  }
  await expect(page.getByTestId("journey-speaking")).toBeVisible();
  await page.getByRole("button", { name: "Listen to the sentence", exact: true }).click();
  await page.getByRole("button", { name: "Continue with listening practice" }).click();
  await page.getByRole("button", { name: "Start the conversation" }).click();
  await page.getByLabel("Your reply in Mandarin").fill("我想要一杯美式。");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByRole("button", { name: "Complete lesson" })).toBeEnabled();
  await expect.poll(() => progress().chatMessages?.some(m => m.role === "user" && m.content === "我想要一杯美式。")).toBe(true);
  await page.reload();
  await expect(page.getByText("我想要一杯美式。", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Complete lesson" }).click();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
  expect(progress().stepId).toBe("complete");
  expect(progress().speakingPath).toBe("listening");
});

test("failed saves stay on the activity and can be retried", async ({ page }) => {
  const progress = await setup(page, { stepId: lessonStepIds(lesson)[1] }, true);
  await page.getByTestId("grammar-continue").click();
  await expect(page.getByRole("alert").filter({ hasText: "Could not save progress" })).toContainText("Could not save progress");
  expect(progress().stepId).toBe(lessonStepIds(lesson)[1]);
  await page.getByRole("button", { name: "Retry saving" }).click();
  await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-kind", "check");
});

test("journey grammar teaching fits desktop and mobile", async ({ page }) => {
  await setup(page, { stepId: lessonStepIds(lesson)[1] });
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByTestId("grammar-teaching")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width !== 320) await page.screenshot({ path: `/tmp/journey-teaching-${width}.png`, fullPage: true, animations: "disabled" });
  }
});

test("speaking records the lesson sentence and connects its scoring session", async ({ page }) => {
  await page.context().grantPermissions(["microphone"]);
  const progress = await setup(page, { stepId: "speaking" });
  await page.route("**/api/topic-islands/island/lesson-speaking", route => route.fulfill({ json: { sessionId: "lesson-speaking-session" } }));
  let scored = false;
  await page.route("**/api/pronunciation/score", route => {
    const body = route.request().postDataBuffer()!.toString();
    expect(body).toContain(lesson.speaking.hanzi);
    expect(body).toContain("lesson-speaking-session");
    expect(body).toContain("item-0"); scored = true;
    return route.fulfill({ json: { attemptId: "attempt-1", overallScore: 90, score: { overall: 90, characters: [] }, weakSyllables: [] } });
  });
  await page.getByRole("button", { name: "Practise my pronunciation", exact: true }).click();
  await page.getByRole("button", { name: "Tap to record" }).click();
  await expect(page.getByRole("button", { name: "Stop recording" })).toBeVisible();
  await page.waitForTimeout(900); // Capture enough fake microphone audio to exercise WAV encoding.
  await page.getByRole("button", { name: "Stop recording" }).click();
  await page.getByRole("button", { name: "Practise with Huahua", exact: true }).click();
  await expect(page.getByTestId("journey-conversation")).toBeVisible();
  expect(scored).toBe(true); expect(progress().speakingPath).toBe("spoken");
});


test("per-word skipping saves and resumes without an upfront selection screen", async ({ page }) => {
  const progress = await setup(page, { stepId: "vocabulary" }, false, 300);
  await expect(page.getByText("咖啡", { exact: true })).toBeVisible();
  await expect(page.getByText("Start with what you know", { exact: true })).toHaveCount(0);
  await page.getByTestId("vocabulary-skip-word").click();
  await expect(page.getByText("美式", { exact: true })).toBeVisible();
  expect(progress().vocabularyKnownIds).toEqual(["coffee"]);
  await page.reload();
  await expect(page.getByText("美式", { exact: true })).toBeVisible();
  await page.getByTestId("lesson-teach-continue").click();
  await expect(page.getByTestId("lesson-match")).toBeVisible();
  await expect(page.getByTestId("match-tile-coffee")).toHaveCount(0);
  await page.getByTestId("match-tile-americano").click();
  await page.getByTestId("match-slot-americano").click();
  await page.getByTestId("lesson-match-continue").click();
  await expect(page.getByTestId("grammar-teaching")).toBeVisible();
});

test("a failed skip save preserves the current word and retries without skipping another", async ({ page }) => {
  const progress = await setup(page, { stepId: "vocabulary" }, true, 200);
  await page.getByTestId("vocabulary-skip-word").click();
  await expect(page.getByRole("alert").filter({ hasText: "Could not save progress" })).toBeVisible();
  await expect(page.getByText("咖啡", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retry saving" }).click();
  await expect(page.getByText("美式", { exact: true })).toBeVisible();
  expect(progress().vocabularyKnownIds).toEqual(["coffee"]);
});

test("vocabulary layout fits small screens and respects reduced motion", async ({ page }) => {
  await setup(page);
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByTestId("vocabulary-skip-word")).toBeVisible();
    if (width !== 320) await page.screenshot({ path: `/tmp/journey-vocabulary-${width}.png`, fullPage: true, animations: "disabled" });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.getByTestId("vocabulary-skip-word").evaluate(element => getComputedStyle(element).transitionDuration)).toBe("0s");
});


test("writing autosaves preserve focus, edits and grading feedback without reloading", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const progress = await setup(page, { stepId: "practice:1" }, false, 1200, writingLesson);
  const answer = page.getByTestId("writing-answer");
  await answer.fill("你想按月订阅还是按年订阅？");
  await page.waitForRequest(request => request.url().endsWith("/lesson-progress"));
  await expect(answer).toBeEnabled({ timeout: 400 });
  await expect(answer).toBeFocused();
  await answer.press("End");
  await answer.press("Backspace");
  await answer.pressSequentially("？");
  await page.getByTestId("writing-check").click();
  await expect(page.getByText("Good use of a choice question.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "All progress saved" })).toBeVisible();
  await expect(answer).toHaveValue("你想按月订阅还是按年订阅？");
  await expect(page.getByText("Good use of a choice question.")).toBeVisible();
  expect(progress().writingResponses?.["practice:1"]).toBe("你想按月订阅还是按年订阅？");
  expect(errors).toEqual([]);
  await page.getByTestId("writing-check").click();
  await expect(page.getByTestId("journey-speaking")).toBeVisible();
});

test("a writing check error keeps the answer and only retries when asked", async ({ page }) => {
  await setup(page, { stepId: "practice:1" }, false, 0, writingLesson);
  let checks = 0;
  await page.route("**/api/topic-islands/island/lesson-writing", route => {
    checks++;
    return route.fulfill({ status: 503, json: { error: "Grading temporarily unavailable" } });
  });
  await page.getByTestId("writing-answer").fill("你想按月订阅还是按年订阅？");
  await page.getByTestId("writing-check").click();
  await expect(page.getByText("We couldn’t check your answer just now. Please try again.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "All progress saved" })).toBeVisible();
  expect(checks).toBe(1);
  await expect(page.getByTestId("writing-answer")).toHaveValue("你想按月订阅还是按年订阅？");
  await expect(page.getByTestId("writing-check")).toHaveText("Try again");
});

test("query updates do not reload an active lesson or discard writing feedback", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await setup(page, { stepId: "practice:1" }, false, 0, writingLesson);
  let loads = 0;
  await page.route("**/api/topic-islands/island", route => {
    loads++;
    return route.fulfill({ json: { island: { id: "island" }, words: [], learn_ready: true,
      teaching: { lesson: writingLesson, progress: { stepId: "practice:1" }, revision: 0 } } });
  });
  await page.goto("/journey-teaching-browser-test/island?journeyFirst=1");
  await expect(page.getByTestId("writing-answer")).toBeVisible();
  await page.getByTestId("writing-answer").fill("你想按月订阅还是按年订阅？");
  await page.getByTestId("writing-check").click();
  await expect(page.getByText("Good use of a choice question.")).toBeVisible();
  const initialLoads = loads; // Development Strict Mode may perform an initial aborted fetch.
  await page.evaluate(() => window.history.replaceState(null, "", "?journeyFirst=1&view=lesson"));
  await expect(page.getByRole("status").filter({ hasText: "All progress saved" })).toBeVisible();
  await expect(page.getByText("Good use of a choice question.")).toBeVisible();
  expect(loads).toBe(initialLoads);
  expect(errors).toEqual([]);
});


test("minimal lesson loading fits desktop and mobile, then opens the prepared lesson", async ({ page }) => {
  await setup(page);
  await page.route("**/api/journey-teaching-fixture", route => route.fulfill({ json: { lesson: null, progress: { stepId: "vocabulary" }, revision: 0 } }));
  let release!: () => void;
  const prepared = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/topic-islands/island/lesson", async route => {
    await prepared;
    return route.fulfill({ json: { lesson, progress: { stepId: "vocabulary" }, revision: 0 } });
  });
  await page.reload();
  const loading = page.getByTestId("journey-loading");
  try {
    await expect(loading).toBeVisible();
    await expect(loading.getByRole("heading", { name: "A little closer to your next conversation." })).toBeVisible();
    await expect(loading).not.toContainText("example sentences");
    await expect(loading.getByRole("progressbar")).toHaveCount(0);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (width !== 320) await page.screenshot({ path: `/tmp/journey-minimal-loading-${width}.png`, animations: "disabled", fullPage: true });
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await loading.locator('[aria-hidden="true"]').first().evaluate(element => getComputedStyle(element).animationName)).toBe("none");
  } finally { release(); }
  await expect(page.getByTestId("lesson-vocabulary")).toBeVisible();
});

test("minimal preparation keeps an accessible retry after a failed request", async ({ page }) => {
  await setup(page);
  await page.route("**/api/journey-teaching-fixture", route => route.fulfill({ json: { lesson: null, progress: { stepId: "vocabulary" }, revision: 0 } }));
  let attempts = 0;
  await page.route("**/api/topic-islands/island/lesson", route => {
    attempts++;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { error: "Your lesson couldn’t load. Please try again." } })
      : route.fulfill({ json: { lesson, progress: { stepId: "vocabulary" }, revision: 0 } });
  });
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "Your lesson couldn’t load." })).toBeVisible();
  await expect(page.getByTestId("journey-loading").getByRole("status")).toHaveCount(0);
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByTestId("lesson-vocabulary")).toBeVisible();
});

test("guided chat keeps suggestions editable, saves them and fits desktop and mobile", async ({ page }) => {
  const progress = await setup(page, { stepId: "chat", chatMessages: [{ role: "assistant", content: "你想按月订阅还是按年订阅？", suggestions: ["按月订阅", "按年订阅"] }] }, false, 300, writingLesson);
  const chat = page.getByTestId("journey-conversation");
  await expect(chat.getByRole("img")).toHaveAttribute("src", "/characters/capybara-profile.png");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const box = await chat.getByRole("button", { name: "Send reply", exact: true }).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(width === 1440 ? 960 : 844);
    if (width !== 320) await page.screenshot({ path: `/tmp/journey-chat-${width}.png`, fullPage: true, animations: "disabled" });
  }
  let translations = 0;
  await page.route("**/api/story/english", route => {
    translations++;
    return route.fulfill({ json: { english: "Would you like a monthly or yearly subscription?" } });
  });
  await chat.getByRole("button", { name: "Show meaning", exact: true }).click();
  await expect(chat.getByText("Would you like a monthly or yearly subscription?", { exact: true })).toBeVisible();
  await chat.getByRole("button", { name: "Hide meaning", exact: true }).click();
  await expect(chat.getByText("Would you like a monthly or yearly subscription?", { exact: true })).toHaveCount(0);
  await chat.getByRole("button", { name: "Show meaning", exact: true }).click();
  expect(translations).toBe(1);
  let requests = 0;
  await page.route("**/api/learn-chat", async route => {
    requests++;
    const body = route.request().postDataJSON();
    expect(body.replySuggestions).toBe(true);
    expect(body.messages.at(-1).content).toBe("我喜欢按月订阅。");
    await new Promise(resolve => setTimeout(resolve, 400));
    return route.fulfill({ json: { message: "你喜欢用电脑还是手机？", suggestions: ["电脑", "手机"] } });
  });
  await chat.getByRole("button", { name: "按月订阅", exact: true }).click();
  const reply = page.getByLabel("Your reply in Mandarin");
  await expect(reply).toHaveValue("按月订阅");
  await expect(reply).toBeFocused();
  expect(requests).toBe(0);
  await reply.fill("我喜欢按月订阅。");
  await reply.press("Enter");
  await expect(chat.getByText("Huahua is replying…", { exact: true })).toBeVisible();
  await expect(chat.getByRole("button", { name: "电脑", exact: true })).toBeEnabled();
  expect(requests).toBe(1);
  expect(progress().chatMessages?.at(-1)?.suggestions).toEqual(["电脑", "手机"]);
  await page.reload();
  await expect(chat.getByRole("button", { name: "电脑", exact: true })).toBeVisible();
  await expect(chat.getByText("我喜欢按月订阅。", { exact: true })).toBeVisible();
});

test("a failed chat request preserves the draft and can be retried without duplicate turns", async ({ page }) => {
  const progress = await setup(page, { stepId: "chat", chatMessages: [{ role: "assistant", content: "你想喝什么？" }] });
  let attempts = 0;
  await page.route("**/api/learn-chat", route => {
    attempts++;
    return attempts === 1 ? route.fulfill({ status: 503, json: { error: "Chat is temporarily unavailable." } })
      : route.fulfill({ json: { message: "好的！", suggestions: [] } });
  });
  const reply = page.getByLabel("Your reply in Mandarin");
  await reply.fill("我想喝咖啡。");
  await reply.dispatchEvent("keydown", { key: "Enter", code: "Enter", isComposing: true });
  expect(attempts).toBe(0);
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
  await expect(page.getByTestId("journey-conversation").getByRole("alert")).toContainText("Your reply is still here.");
  await expect(reply).toHaveValue("我想喝咖啡。");
  expect(progress().chatMessages).toHaveLength(1);
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
  await expect(page.getByRole("button", { name: "Complete lesson", exact: true })).toBeEnabled();
  await expect.poll(() => progress().chatMessages?.filter(message => message.role === "user").length).toBe(1);
});

test("saved chat hides pinyin by default and places legacy hints above the reply bar", async ({ page }) => {
  const pronunciation = "Nǐ gèng cháng yòng diànnǎo, háishi shǒujī app?";
  const question = "你更常用电脑，还是手机 app？";
  const saved = `${question}\n(${pronunciation})\nHint: answer “电脑” or “手机 app”.`;
  await setup(page, { stepId: "chat", chatMessages: [{ role: "assistant", content: saved }] }, false, 0, writingLesson);
  const chat = page.getByTestId("journey-conversation");
  await expect(chat.getByText(question, { exact: true })).toBeVisible();
  await expect(chat.getByText(pronunciation, { exact: true })).toHaveCount(0);
  await expect(chat).not.toContainText("Hint: answer");
  const toggle = chat.getByRole("button", { name: "Show pinyin", exact: true });
  await toggle.click();
  await expect(chat.getByText(pronunciation, { exact: true })).toBeVisible();
  await chat.getByRole("button", { name: "Hide pinyin", exact: true }).click();
  await expect(chat.getByText(pronunciation, { exact: true })).toHaveCount(0);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
    const chip = chat.getByRole("button", { name: "电脑", exact: true });
    const input = page.getByLabel("Your reply in Mandarin");
    const chipBox = await chip.boundingBox(), inputBox = await input.boundingBox();
    expect(chipBox!.y + chipBox!.height).toBeLessThanOrEqual(inputBox!.y);
    expect(inputBox!.y - chipBox!.y - chipBox!.height).toBeLessThan(30);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width !== 320) await page.screenshot({ path: `/tmp/journey-chat-pinyin-${width}.png`, fullPage: true, animations: "disabled" });
  }
  await chat.getByRole("button", { name: "手机 app", exact: true }).click();
  await expect(page.getByLabel("Your reply in Mandarin")).toHaveValue("手机 app");
  await page.reload();
  await expect(chat.getByRole("button", { name: "Show pinyin", exact: true })).toBeVisible();
  await expect(chat.getByRole("button", { name: "电脑", exact: true })).toBeVisible();
});

for (const level of ["A0", "A1", "A2", "B1", "B2", "C1"]) test(`${level} chat starts, sends, shows support and resumes`, async ({ page }) => {
  const content: JourneyLesson = { ...lesson, objective: selectObjective(level, 1), mission: "Have a conversation about coffee." };
  const progress = await setup(page, { stepId: "chat" }, false, 0, content);
  let turns = 0;
  await page.route("**/api/learn-chat", route => {
    turns++;
    const body = route.request().postDataJSON();
    expect(body.replySuggestions).toBe(true);
    return route.fulfill({ json: turns === 1 ? { message: "你喜欢喝咖啡吗？", suggestions: ["喜欢", "不喜欢"] } : { message: "我也喜欢！你喜欢热的还是冰的？", suggestions: ["热的", "冰的"] } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Start the conversation", exact: true }).click();
  const chat = page.getByTestId("journey-conversation");
  await expect(chat.getByRole("button", { name: "Show pinyin", exact: true })).toBeVisible();
  await chat.getByRole("button", { name: "Show pinyin", exact: true }).click();
  await expect(chat.getByRole("button", { name: "Hide pinyin", exact: true })).toBeVisible();
  await chat.getByRole("button", { name: "喜欢", exact: true }).click();
  await expect(page.getByLabel("Your reply in Mandarin")).toHaveValue("喜欢");
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
  await expect(chat.getByRole("button", { name: "热的", exact: true })).toBeEnabled();
  expect(progress().chatMessages).toHaveLength(3);
  await page.reload();
  await expect(chat.getByText("喜欢", { exact: true })).toBeVisible();
  await expect(chat.getByRole("button", { name: "热的", exact: true })).toBeVisible();
  await chat.getByRole("button", { name: "Complete lesson", exact: true }).click();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
});

test("a saved fake-success reply can be recovered without duplicating the learner or clearing a draft", async ({ page }) => {
  const fallback = "Let's practice! Try using one of your new words in a sentence.";
  const progress = await setup(page, { stepId: "chat", chatMessages: [{ role: "assistant", content: "你更常用电脑还是手机？" }, { role: "user", content: "电脑" }, { role: "assistant", content: fallback }] });
  const chat = page.getByTestId("journey-conversation");
  await expect(chat).not.toContainText(fallback);
  await expect(chat.getByText("Huahua’s reply didn’t load.", { exact: true })).toBeVisible();
  await page.getByLabel("Your reply in Mandarin").fill("我想补充一点。");
  await page.route("**/api/learn-chat", route => {
    const history = route.request().postDataJSON().messages;
    expect(history).toHaveLength(2);
    expect(history.at(-1)).toEqual({ role: "user", content: "电脑" });
    expect(history.some((message: { content: string }) => message.content === fallback)).toBe(false);
    return route.fulfill({ json: { message: "我也喜欢用电脑。你常用什么软件？", suggestions: ["办公软件", "设计软件"] } });
  });
  await chat.getByRole("button", { name: "Retry Huahua’s reply", exact: true }).click();
  await expect(chat.getByRole("button", { name: "办公软件", exact: true })).toBeEnabled();
  await expect(page.getByLabel("Your reply in Mandarin")).toHaveValue("我想补充一点。");
  await expect.poll(() => progress().chatMessages?.filter(message => message.role === "user").length).toBe(1);
  expect(progress().chatMessages?.some(message => message.content === fallback)).toBe(false);
});

test("journey accepts swapped identical character tiles and saves advancement", async ({ page }) => {
  const content = structuredClone(lesson);
  const step = grammarSteps(content.curriculum)[1];
  if (step.kind !== "check" || step.practice.kind !== "build") throw Error();
  step.practice.build.chunks = [{ id: "hua1", label: "华" }, { id: "hua2", label: "华" }, { id: "can", label: "能看" }, { id: "market", label: "股市" }];
  step.practice.build.order = ["hua1", "hua2", "can", "market"];
  step.practice.build.result.hanzi = "华华能看股市。";
  const progress = await setup(page, { stepId: step.id }, false, 0, content);
  for (const id of ["hua2", "hua1", "can", "market"]) await page.getByTestId(`build-chunk-${id}`).click();
  await page.getByTestId("lesson-build-check").click();
  await page.getByTestId("lesson-build-continue").click();
  await expect.poll(() => progress().stepId).toBe("practice:0");
  await page.reload();
  await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step", "practice:0");
});

for (const legacy of [false, true]) test(`onboarding ${legacy ? "legacy" : "shared"} builder accepts interchangeable character tiles`, async ({ page }) => {
  await page.route("**/api/tts", route => route.fulfill({json:{audioContent:testAudio}}));
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { const audio=this; setTimeout(()=>audio.dispatchEvent(new Event("ended")),20);return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { cancel() {}, speak() {} } });
  });
  await page.goto(`/journey-teaching-browser-test/build${legacy ? "?legacy=1" : ""}`);
  for (const id of ["hua2", "hua1", "can", "market"]) await page.getByTestId(`build-chunk-${id}`).click();
  await page.getByTestId("lesson-build-check").click();
  await page.getByTestId("lesson-build-continue").click();
  await expect(page.getByText("Build complete", { exact: true })).toBeVisible();
});

for (const last of [false, true]) test(`finishing ${last ? "the final" : "a"} journey lesson opens its word list after saving`, async ({ page }) => {
  const initial: LessonProgress = { stepId: "chat", chatMessages: [{role:"assistant",content:"你好"},{role:"user",content:"你好"}] };
  const progress = await setup(page, initial, false, 200);
  let completions = 0, starts = 0;
  await page.route("**/api/topic-islands/island", route => route.fulfill({json:{
    island:{id:"island"},words:[],learn_ready:true,
    journeyContext:{journeyId:"journey",journeyIslandId:"node",order:last?5:1},
    teaching:{lesson,progress:initial,revision:0},
  }}));
  await page.route("**/api/journey/journey/complete", route => {
    expect(progress().stepId).toBe("complete");
    expect(route.request().postDataJSON()).toEqual({journeyIslandId:"node"});
    completions++;
    return route.fulfill({json:{ok:true,journeyCompleted:last,nextIslandOrder:last?null:2}});
  });
  await page.route("**/api/journey/journey/start-island", route => {
    starts++;expect(route.request().postDataJSON()).toEqual({order:2});
    return route.fulfill({json:{islandId:"next-island"}});
  });
  const destination="/app/topic-islands/island?view=words";
  await page.route("**/app/topic-islands/island**", route=>route.fulfill({contentType:"text/html",body:"<h1>Lesson word list</h1>"}));
  await page.goto("/journey-teaching-browser-test/island");
  await page.getByRole("button",{name:"Complete lesson",exact:true}).click();
  await page.waitForURL(url=>url.pathname+url.search===destination);
  expect(completions).toBe(1);expect(starts).toBe(0);
});

test("failed journey handoff keeps completion saved and offers a retry", async ({page})=>{
  const initial:LessonProgress={stepId:"chat",chatMessages:[{role:"user",content:"你好"}]};
  const progress=await setup(page,initial);
  let completions=0;
  await page.route("**/api/topic-islands/island",r=>r.fulfill({json:{island:{id:"island"},words:[],learn_ready:true,journeyContext:{journeyId:"journey",journeyIslandId:"node",order:1},teaching:{lesson,progress:initial,revision:0}}}));
  await page.route("**/api/journey/journey/complete",r=>{
    completions++;
    return completions===1?r.fulfill({status:503,json:{error:"Could not unlock the next lesson"}}):r.fulfill({json:{ok:true,journeyCompleted:false,nextIslandOrder:2}});
  });
  await page.route("**/api/journey/journey/start-island",r=>r.fulfill({json:{islandId:"next-island"}}));
  await page.route("**/app/topic-islands/island**",r=>r.fulfill({contentType:"text/html",body:"<h1>Lesson word list</h1>"}));
  await page.goto("/journey-teaching-browser-test/island");
  await page.getByRole("button",{name:"Complete lesson",exact:true}).click();
  await expect(page.getByRole("alert").filter({hasText:"Could not unlock the next lesson"})).toBeVisible();
  expect(progress().stepId).toBe("complete");expect(page.url()).toContain("/journey-teaching-browser-test/island");
  await page.getByRole("button",{name:"Try again",exact:true}).click();
  await page.waitForURL("**/app/topic-islands/island?view=words");
  expect(completions).toBe(2);
});

test("failed final lesson save cannot leave for the word list",async({page})=>{
  const initial:LessonProgress={stepId:"chat",chatMessages:[{role:"user",content:"你好"}]};
  const progress=await setup(page,initial,true);
  let completions=0;
  await page.route("**/api/topic-islands/island",r=>r.fulfill({json:{island:{id:"island"},words:[],learn_ready:true,journeyContext:{journeyId:"journey",journeyIslandId:"node",order:5},teaching:{lesson,progress:initial,revision:0}}}));
  await page.route("**/api/journey/journey/complete",r=>{completions++;return r.fulfill({json:{ok:true,journeyCompleted:true,nextIslandOrder:null}});});
  await page.route("**/app/topic-islands/island**",r=>r.fulfill({contentType:"text/html",body:"<h1>Lesson word list</h1>"}));
  await page.goto("/journey-teaching-browser-test/island");
  await page.getByRole("button",{name:"Complete lesson",exact:true}).click();
  await expect(page.getByRole("alert").filter({hasText:"Could not save progress"})).toBeVisible();
  expect(completions).toBe(0);expect(progress().stepId).toBe("chat");
  await page.getByRole("button",{name:"Retry saving",exact:true}).click();

  await page.waitForURL("**/app/topic-islands/island?view=words");expect(completions).toBe(1);
});

test("journey audio uses generated sentences, retries locally and never calls guest audio",async({page})=>{
  await setup(page,{stepId:lessonStepIds(lesson)[1]});
  let guest=0,requests=0;
  await page.route("**/api/onboarding/**",r=>{guest++;return r.abort();});
  await page.route("**/api/tts",r=>{
    requests++;expect(r.request().postDataJSON().text).toBe(lesson.curriculum.cards[0].examples[0].hanzi);
    return requests===1?r.fulfill({status:503,json:{error:"Temporary outage"}}):r.fulfill({json:{audioContent:testAudio}});
  });
  const listen=page.getByRole("button",{name:`Listen: ${lesson.curriculum.cards[0].examples[0].hanzi}`,exact:true});
  await listen.click();await expect(page.getByText("This audio couldn’t play. Try again.")).toBeVisible();
  await listen.click();await expect(page.getByText("This audio couldn’t play. Try again.")).toHaveCount(0);
  expect(requests).toBe(2);expect(guest).toBe(0);
  await page.getByTestId("grammar-continue").click();
  await expect(page.getByTestId("journey-build")).toBeVisible();
  await expect(page.getByText(/Audio is unavailable right now/)).toHaveCount(0);
});

test("journey vocabulary resumes a taught word and completes its own matching practice",async({page})=>{
  const progress=await setup(page);
  await page.getByTestId("lesson-teach-continue").click();
  await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-vocabulary-index","1");
  await page.reload();await expect(page.getByTestId("lesson-vocabulary")).toHaveAttribute("data-vocabulary-index","1");
  await page.getByTestId("lesson-teach-continue").click();
  for(const word of lesson.words){await page.getByTestId(`match-tile-${word.id}`).click();await page.getByTestId(`match-slot-${word.id}`).click();}
  await page.getByTestId("lesson-match-continue").click();
  await expect(page.getByTestId("grammar-teaching")).toBeVisible();expect(progress().stepId).toBe(lessonStepIds(lesson)[1]);
});

test("journey writing discards grading results when the learner edits their answer",async({page})=>{
  await setup(page,{stepId:"practice:1"},false,0,writingLesson);
  let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/topic-islands/island/lesson-writing",async r=>{await gate;await r.fulfill({json:{status:"correct",feedback:"Stale grading result"}}).catch(()=>{});});
  const answer=page.getByTestId("writing-answer");await answer.fill("你想按月订阅还是按年订阅？");
  const checked=page.waitForRequest(r=>r.url().endsWith("/lesson-writing"));await page.getByTestId("writing-check").click();await checked;
  await answer.fill("我想按年订阅。");release();
  await expect(page.getByTestId("writing-check")).toHaveText("Check my answer");
  await expect(page.getByText("Stale grading result")).toHaveCount(0);await expect(answer).toHaveValue("我想按年订阅。");
});

test("journey speaking offers a saved reading path when audio cannot play",async({page})=>{
  const progress=await setup(page,{stepId:"speaking"});
  await page.route("**/api/tts",r=>r.fulfill({status:503,json:{error:"Unavailable"}}));
  await page.getByRole("button",{name:"Listen to the sentence",exact:true}).click();
  await page.getByRole("button",{name:"Continue with reading practice",exact:true}).click();
  await expect(page.getByTestId("journey-conversation")).toBeVisible();expect(progress().speakingPath).toBe("reading");
});

test("journey preparation recovers from a failed load without generating an already-ready lesson",async({page})=>{
  await setup(page);let ready=false,generations=0;
  await page.route("**/api/topic-islands/preparing-island",r=>ready?r.fulfill({json:{island:{id:"preparing-island",status:"ready"},learn_ready:true}}):r.abort("failed"));
  await page.route("**/api/topic-islands/preparing-island/generate-batch",r=>{generations++;return r.fulfill({json:{ok:true}});});
  await page.route("**/app/topic-islands/preparing-island/learn**",r=>r.fulfill({contentType:"text/html",body:"<h1>Prepared lesson</h1>"}));
  await page.goto("/journey-teaching-browser-test/preparing-island/preparing");
  await expect(page.getByRole("heading",{name:"Lesson preparation paused"})).toBeVisible();
  ready=true;await page.getByRole("button",{name:"Retry preparation",exact:true}).click();
  await page.waitForURL("**/app/topic-islands/preparing-island/learn");expect(generations).toBe(0);
});

test("journey generation network failure has an explicit retry and no unhandled rejection",async({page})=>{
  await setup(page);let generated=false,available=false;const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/api/topic-islands/preparing-island",r=>r.fulfill({json:{island:{id:"preparing-island",status:generated?"ready":"draft"},learn_ready:generated}}));
  await page.route("**/api/topic-islands/preparing-island/generate-batch",r=>{if(!available)return r.abort("failed");generated=true;return r.fulfill({json:{ok:true}});});
  await page.route("**/app/topic-islands/preparing-island/learn**",r=>r.fulfill({contentType:"text/html",body:"<h1>Prepared lesson</h1>"}));
  await page.goto("/journey-teaching-browser-test/preparing-island/preparing");
  await expect(page.getByRole("heading",{name:"Lesson preparation paused"})).toBeVisible();
  available=true;await page.getByRole("button",{name:"Retry preparation",exact:true}).click();
  await page.waitForURL("**/app/topic-islands/preparing-island/learn");expect(generated).toBe(true);expect(errors).toEqual([]);
});

for (const width of [390, 1280]) test(`conversation completion is available before the first reply at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const progress = await setup(page, { stepId: "chat" });
  const chat = page.getByTestId("journey-conversation");
  const finish = chat.getByRole("button", { name: "Complete lesson", exact: true });
  await expect(chat.getByText("Ready to move on?", { exact: true })).toBeVisible();
  await expect(chat.getByText("Complete anytime, or keep chatting above.", { exact: true })).toBeVisible();
  await expect(finish).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `/private/tmp/journey-completion-bar-${width}.png`, fullPage: true });
  await finish.click();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
  expect(progress().stepId).toBe("complete");
  expect(progress().chatMessages ?? []).toEqual([]);
});

test("conversation can complete while Huahua is still replying", async ({ page }) => {
  const progress = await setup(page, { stepId: "chat" });
  await page.route("**/api/learn-chat", async route => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.fulfill({ json: { message: "你好！" } }).catch(() => {});
  });
  await page.getByRole("button", { name: "Start the conversation", exact: true }).click();
  await expect(page.getByText("Huahua is replying…", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Complete lesson", exact: true }).click();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
  expect(progress().stepId).toBe("complete");
});

test("journey correct answers celebrate once, while restored lessons stay quiet", async ({ page }) => {
  await mockJourneyCelebrationAudio(page);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.addInitScript(() => {
    (window as any).journeySuccesses = 0;
    window.addEventListener("lingo:journey-success", () => (window as any).journeySuccesses++);
  });
  await setup(page, { stepId: lessonStepIds(lesson)[2] });
  expect(await page.evaluate(() => (window as any).journeySuccesses)).toBe(0);
  const build = grammarSteps(lesson.curriculum).find(step => step.kind !== "teach" && step.practice.kind === "build");
  if (!build || build.kind === "teach" || build.practice.kind !== "build") throw new Error("Missing build activity");
  for (const id of build.practice.build.order) await page.getByTestId(`build-chunk-${id}`).click();
  await page.getByTestId("lesson-build-check").click();
  await expect.poll(() => page.evaluate(() => (window as any).journeySuccesses)).toBe(1);
  await expect(page.locator("canvas[data-pronunciation-celebration]")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).journeySoundStarts)).toBe(1);
  // Capture after the first confetti frames have painted.
  await page.waitForTimeout(180);
  await page.screenshot({ path: "/private/tmp/journey-celebration.png", fullPage: false });
  await page.getByTestId("lesson-build-continue").click();
  expect(await page.evaluate(() => (window as any).journeySuccesses)).toBe(1);
});

async function mockJourneyCelebrationAudio(page: Page) {
  await page.route("**/audio/pronunciation-fairy-dust.mp3", route => route.fulfill({ body: "audio", contentType: "audio/mpeg" }));
  await page.addInitScript(() => {
    (window as any).journeySoundStarts = 0;
    (window as any).AudioContext = class {
      state = "running"; destination = {};
      resume() { return Promise.resolve(); }
      decodeAudioData() { return Promise.resolve({}); }
      createBufferSource() { return { connect() {}, disconnect() {}, stop() {}, start() { (window as any).journeySoundStarts++; } }; }
      createGain() { return { gain: { value: 0 }, connect() {}, disconnect() {} }; }
    };
  });
}

test("journey completion celebrates once and restoring completion stays quiet", async ({ page }) => {
  await mockJourneyCelebrationAudio(page);
  await setup(page, { stepId: "chat" });
  await page.getByRole("button", { name: "Complete lesson", exact: true }).click();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).journeySoundStarts)).toBe(1);
  await page.reload();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
  expect(await page.evaluate(() => (window as any).journeySoundStarts)).toBe(0);
  await expect(page.locator("canvas[data-pronunciation-celebration]")).toHaveCount(0);
});

test("journey celebrations respect muted sound and reduced motion", async ({ page }) => {
  await mockJourneyCelebrationAudio(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("lingo-celebration-sound", "off"));
  await setup(page, { stepId: "chat" });
  await page.getByRole("button", { name: "Complete lesson", exact: true }).click();
  await expect(page.getByTestId("journey-lesson-complete")).toBeVisible();
  await expect(page.locator("canvas[data-pronunciation-celebration]")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).journeySoundStarts)).toBe(0);
});

test("skipping the last word still practises previously taught words", async ({ page }) => {
  const progress = await setup(page);
  await page.getByTestId("lesson-teach-continue").click();
  await expect(page.getByText("美式", { exact: true })).toBeVisible();
  await page.getByTestId("vocabulary-skip-word").click();
  await expect(page.getByTestId("lesson-match")).toBeVisible();
  await expect(page.getByTestId("match-tile-americano")).toHaveCount(0);
  await page.getByTestId("match-tile-coffee").click();
  await page.getByTestId("match-slot-coffee").click();
  await page.getByTestId("lesson-match-continue").click();
  await expect(page.getByTestId("grammar-teaching")).toBeVisible();
  expect(progress().vocabularyKnownIds).toEqual(["americano"]);
});

test("legacy word checkpoints hide the grammar pattern and keep the next word on resume", async ({ page }) => {
  const legacy = structuredClone(lesson);
  legacy.words.unshift({id:"grammar-core",hanzi:"想要",pinyin:"xiǎng yào",label:"would like"});
  legacy.curriculum.vocabularyGroups.unshift({id:"core",title:"Pattern",wordIds:["grammar-core"]});
  await setup(page, {stepId:"vocabulary",vocabularyChecked:true,vocabularyIndex:1},false,0,legacy);
  await expect(page.getByText("咖啡", {exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Listen: 想要",exact:true})).toHaveCount(0);
  await page.getByTestId("lesson-teach-continue").click();
  await expect(page.getByText("美式", {exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText("美式", {exact:true})).toBeVisible();
});

test("journey word matching supports dragging, wrong drops, cancellation and keyboard matching", async ({ page }) => {
  await setup(page, {stepId:"vocabulary",vocabularyChecked:true,vocabularyFlow:"inline",vocabularyTesting:true});
  const coffee = page.getByTestId("match-tile-coffee");
  const americano = page.getByTestId("match-tile-americano");
  await coffee.dragTo(page.getByTestId("match-slot-americano"));
  await expect(page.getByText("Those do not match. Choose another pair.", {exact:true})).toBeVisible();
  await expect(coffee).toBeEnabled();
  await expect(page.getByTestId("lesson-match-continue")).toBeDisabled();
  await coffee.dragTo(page.getByTestId("match-slot-coffee"));
  await expect(coffee).toBeDisabled();
  await expect(coffee).toHaveText("Matched");
  await expect(page.getByTestId("match-slot-coffee")).toContainText("咖啡");
  await expect(page.getByTestId("match-slot-coffee")).toBeDisabled();
  await expect(page.getByText("Those do not match. Choose another pair.", {exact:true})).toHaveCount(0);
  await americano.dragTo(page.getByRole("heading",{name:"Match the Mandarin to its meaning",exact:true}));
  await expect(americano).toBeEnabled();
  await expect(page.getByTestId("lesson-match-continue")).toBeDisabled();
  await americano.focus(); await page.keyboard.press("Enter");
  await page.getByTestId("match-slot-americano").focus(); await page.keyboard.press("Enter");
  await expect(americano).toBeDisabled();
  await expect(page.getByTestId("lesson-match-continue")).toBeEnabled();
});

test.describe("journey touch matching", () => {
  test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:900}});
  test("touch dragging matches words and keeps tap matching available", async ({page}) => {
    await setup(page, {stepId:"vocabulary",vocabularyChecked:true,vocabularyFlow:"inline",vocabularyTesting:true});
    const session = await page.context().newCDPSession(page);
    const source = page.getByTestId("match-tile-coffee");
    await source.scrollIntoViewIfNeeded();
    const from = await source.boundingBox();
    const to = await page.getByTestId("match-slot-coffee").boundingBox();
    if(!from||!to)throw new Error("Missing matching tiles");
    const x=from.x+from.width/2,y=from.y+from.height/2,tx=to.x+to.width/2,ty=to.y+to.height/2;
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    for(let step=1;step<=6;step++)await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+(tx-x)*step/6,y:y+(ty-y)*step/6}]});
    await expect(page.getByTestId("match-slot-coffee")).toHaveAttribute("data-drop-active","true");
    await expect.poll(async()=>{
      const box=await page.getByTestId("journey-drag-preview").boundingBox();
      return box?Math.abs(box.x+box.width/2-tx):Infinity;
    }).toBeLessThan(2);
    const preview = await page.getByTestId("journey-drag-preview").boundingBox();
    if(!preview)throw new Error("Missing drag preview");
    expect(Math.abs(preview.x+preview.width/2-tx)).toBeLessThan(2);
    expect(ty-(preview.y+preview.height)).toBeGreaterThanOrEqual(0);
    expect(ty-(preview.y+preview.height)).toBeLessThan(12);
    await page.screenshot({path:"/private/tmp/journey-touch-word-drag.png"});
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await expect(source).toBeDisabled();
    await page.getByTestId("match-tile-americano").tap();
    await page.getByTestId("match-slot-americano").tap();
    await expect(page.getByTestId("lesson-match-continue")).toBeEnabled();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
});

for(const width of [390,1280])test(`drag preview follows the pointer inside the animated lesson at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:650});
  await setup(page,{stepId:"vocabulary",vocabularyChecked:true,vocabularyFlow:"inline",vocabularyTesting:true});
  await page.getByTestId("match-tile-coffee").scrollIntoViewIfNeeded();
  const source=await page.getByTestId("match-tile-coffee").boundingBox();
  const target=await page.getByTestId("match-slot-coffee").boundingBox();
  if(!source||!target)throw new Error("Missing tiles");
  const x=target.x+target.width/2,y=target.y+target.height/2;
  await page.mouse.move(source.x+source.width/2,source.y+source.height/2);await page.mouse.down();
  await page.mouse.move(x,y,{steps:8});
  const preview=await page.getByTestId("journey-drag-preview").boundingBox();
  if(!preview)throw new Error("Missing drag preview");
  expect(Math.abs(preview.x+preview.width/2-x)).toBeLessThan(2);
  expect(y-(preview.y+preview.height)).toBeGreaterThanOrEqual(0);
  expect(y-(preview.y+preview.height)).toBeLessThan(12);
  await page.screenshot({path:`/private/tmp/journey-drag-aligned-${width}.png`});
  await page.mouse.up();
  await expect(page.getByTestId("match-slot-coffee")).toContainText("咖啡");
  await expect(page.getByTestId("journey-drag-preview")).toHaveCount(0);
});

for(const width of [1280,390,320]) test("Journey phrase board "+width,async({page})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width,height:width===1280?900:844});
 await page.emulateMedia({reducedMotion:width===320?"reduce":"no-preference"});
 await page.addInitScript(()=>{
  const orig=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   const body=document.documentElement;
   body.dataset.fx=(body.dataset.fx??"")+Math.round((this.buffer?.duration??0)*1000)+",";
   return orig.apply(this,args);
  };
 });
 const content=structuredClone(lesson);
 content.topic="Daily Office Communication";
 content.objective.outcome="Develop a point with additional information";
 const step=grammarSteps(content.curriculum)[1];
 if(step.kind!=="check"||step.practice.kind!=="build")throw Error();
 const prompt=step.practice.build;
 prompt.chunks=["华","华","不仅","看","邮件","而且","写","报告"].map((label,i)=>({
   label,id:"warmup:"+i,pinyin:["huá","huá","bù jǐn","kàn","yóu jiàn","ér qiě","xiě","bào gào"][i]
 }));
 prompt.order=prompt.chunks.map(c=>c.id);
 prompt.result={id:"warmup",hanzi:"华华不仅看邮件，而且写报告。",pinyin:"Huáhuá bù jǐn kàn yóujiàn, érqiě xiě bàogào.",meaning:"Huahua not only reads emails but also writes reports."};
 const speeches:string[]=[];
 const progress=await setup(page,{stepId:step.id},false,0,content);
 await page.route("**/api/tts",r=>{speeches.push(r.request().postDataJSON().text);return r.fulfill({json:{audioContent:testAudio}})});
 const board=page.getByTestId("lesson-build");
 const tray=board.getByTestId("lesson-build-tray");
 const check=board.getByTestId("lesson-build-check");
 const word=(n:number)=>board.getByTestId("build-chunk-warmup:"+n);
 const placed=(n:number)=>board.getByTestId("placed-chunk-warmup:"+n);
 const button=(name:string)=>board.getByRole("button",{name,exact:true});
 await expect(board.getByTestId("painted-guide")).toBeVisible();
 await expect(check).toBeDisabled();
 await button("Show pinyin").click();
 await expect(word(2)).toContainText("bù jǐn");
 const snap=async(name:string)=>{
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   if(process.env.ISLAND_REVIEW_DIR)await page.screenshot({path:process.env.ISLAND_REVIEW_DIR+"/journey-"+width+"-"+name+".png",fullPage:true});
 };
 await snap("start");
 if(width===390){
   await word(1).scrollIntoViewIfNeeded();
   const from=await word(1).boundingBox(),to=await tray.boundingBox();
   const cdp=await page.context().newCDPSession(page);
   for(const [type,box] of [["touchStart",from],["touchMove",to],["touchEnd",null]] as const)
    await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:box?[{x:box.x+12,y:box.y+12}]:[]});
   await cdp.detach();
 }else await word(1).dragTo(tray);
 await expect(placed(1)).toBeVisible();
 await expect.poll(()=>page.locator("html").getAttribute("data-fx")).toContain("62,");
 if(width===320)expect(await placed(1).evaluate(el=>el.getAnimations().length)).toBe(0);
 await page.getByRole("button",{name:"Mute sound effects"}).click();
 const before=await page.locator("html").getAttribute("data-fx");
 await button("Undo").click();
 await expect(word(1)).toBeVisible();
 expect(await page.locator("html").getAttribute("data-fx")).toEqual(before);
 await page.getByRole("button",{name:"Turn on sound effects"}).click();
 await word(1).press("Enter");
 await word(0).click();
 await placed(0).click();
 await expect(word(0)).toBeVisible();
 for(const i of [0,3,2,4,5,6,7])await word(i).click();
 await check.click();
 await expect(board).toContainText("position 3");
 expect(progress().stepId).toBe(step.id);
 if(width===1280)await placed(2).dragTo(placed(3));
 else await placed(2).press("ArrowLeft");
 await expect(tray.locator("button").nth(2)).toContainText("不仅");
 await check.click();
 await expect(board.getByText(/That’s right!/)).toBeVisible();
 await board.getByRole("button",{name:/Listen:/}).click();
 await expect.poll(()=>speeches).toContain(prompt.result.hanzi);

 await page.waitForTimeout(650);
 await snap("correct");
 await board.getByTestId("lesson-build-continue").click();
 await expect.poll(()=>progress().stepId).toBe("practice:0");
 await page.reload();
 await expect(page.getByTestId("grammar-practice")).toHaveAttribute("data-grammar-step","practice:0");
});

for(const width of [390,1280])test("finish opens the island word list after saving "+width,async({page})=>{
 test.setTimeout(45000);
 await page.setViewportSize({width,height:width===390?844:900});
 if(width===390)await page.addInitScript(()=>Object.defineProperty(navigator,"maxTouchPoints",{value:5}));
 const initial:LessonProgress={stepId:"chat",speakingPath:"listening",chatMessages:[
   {role:"assistant",content:"你想喝什么？"},{role:"user",content:"咖啡。"},{role:"assistant",content:"好。"}
 ]};
 const saved=await setup(page,initial,width===390,300);
 const island={id:"island",topic:"Coffee shop",status:"ready",level:"A1",word_target:10};
 const words=Array.from({length:10},(_,i)=>({id:"word-"+i,hanzi:"词"+i,english:"word"+i,pinyin:"cí",sentences:[],position:i+1}));
 await page.route("**/api/topic-islands/island",route=>route.fulfill({json:{island,words,user_plan:"pro",learn_ready:true, journeyContext:{journeyId:"journey",journeyIslandId:"node",order:2,wordsPerWeek:10},
    teaching:{lesson,progress:saved(),revision:0}}}));
 await page.route("**/api/journey/journey/complete",r=>r.fulfill({json:{ok:true}}));
 // Keep the real destination UI in a synthetic local page without an account.
 await page.route("**/app/topic-islands/island?view=words*",route=>{
   expect(saved().stepId).toBe("complete");
   return route.fulfill({status:302,headers:{location:"/journey-teaching-browser-test/island/words?view=words"}});
 });
 await page.goto("/journey-teaching-browser-test/island?journeyFirst=1");
 const finish=page.getByRole("button",{name:"Complete lesson"});
 await expect(finish).toBeEnabled();
 const composer=await page.getByLabel("Your reply in Mandarin").boundingBox();
 expect((await finish.boundingBox())!.y).toBeGreaterThan(composer!.y+composer!.height);
 if(process.env.ISLAND_REVIEW_DIR)await page.screenshot({path:process.env.ISLAND_REVIEW_DIR+"/journey-finish-"+width+".png"});
 await finish.click();
 if(width===390){
   await expect(page.getByText("Could not save progress")).toBeVisible();
   expect(saved().stepId).toBe("chat");
   await expect(page.getByTestId("journey-conversation")).toBeVisible();
   await page.getByRole("button",{name:"Retry saving"}).click();
 }
 const list=page.getByRole("region",{name:"Island word list"});
 await expect(list).toBeVisible({timeout:14000});
 await expect(list.getByText("✓ Lesson complete")).toBeInViewport();
 await expect(list.locator('[data-word-anchor="true"]').first()).toBeInViewport();
 await expect(list.locator('[data-word-anchor="true"]')).toHaveCount(10);
 expect(saved().stepId).toBe("complete");
 if(process.env.ISLAND_REVIEW_DIR)await page.screenshot({path:process.env.ISLAND_REVIEW_DIR+"/journey-words-"+width+".png"});

 const start=page.getByRole("button",{name:/Drag & Drop Matching/});
 const english=page.getByTestId("match-english"),chinese=page.getByTestId("match-chinese");
 const rounds:string[][]=[];
 for(let i=0;i<2;i++){
   await start.click();
   await expect(english).toHaveCount(5);
   await expect(chinese).toHaveCount(5);
   const left=(await english.allTextContents()).map(t=>t.match(/word(\d+)/)![1]);
   const right=(await chinese.allTextContents()).map(t=>t.match(/词(\d+)/)![1]);
   expect(left).not.toEqual(right);
   expect([...left].sort()).toEqual([...right].sort());
   rounds.push(left);
   if(!i){
     await page.getByRole("heading",{name:"Match the pairs"}).evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
     expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
     if(process.env.ISLAND_REVIEW_DIR)await page.screenshot({path:process.env.ISLAND_REVIEW_DIR+"/journey-five-"+width+".png"});
     await page.getByRole("button",{name:"Exit Quiz"}).click();
   }
 }
 expect(new Set(rounds.flat()).size).toBe(10);
 for(const id of rounds[1]){
   const from=english.filter({hasText:"word"+id}),to=chinese.filter({hasText:"词"+id});
   if(width===390){await from.click();await to.click()}else await from.dragTo(to);
   await expect(to).toContainText("word"+id);
 }
 await page.getByRole("button",{name:"Submit Answers"}).click();
 await expect(page.getByRole("heading",{name:"Quiz Complete!"})).toBeVisible();
 await expect(page.getByText(/100%/).first()).toBeVisible();
});
