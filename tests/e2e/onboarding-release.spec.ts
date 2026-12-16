import { readFileSync } from "node:fs";
import { isOnboardingAudioTarget } from "../../lib/onboarding/personalized/firstLesson/audioTargets";
// A local, decodable sound fixture stands in for the external speech provider.
const audioContent = readFileSync("public/onboarding/fairy-dust.mp3").toString(
  "base64",
);
import { test, expect } from "@playwright/test";
import { advanceLesson } from "./helpers/firstLesson";

test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
for (const width of [390, 1280])
  test.describe("onboarding " + width, () => {
    test.use({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    });
    for (const short of [true, false])
      for (let tier = 1; tier <= 6; tier++)
        test(
          (short ? "short" : "standard") + " course " + tier,
          async ({ page }) => {
            test.setTimeout(120000);
            page.setDefaultTimeout(11000);
            const errors: string[] = [];
            page.on("pageerror", (e) => errors.push(e.message));
            const spoken: string[] = [];
            await page.addInitScript(() => {
              const play = HTMLMediaElement.prototype.play;
              HTMLMediaElement.prototype.play = async function () {
                await play.call(this);
                if (this.src.startsWith("blob:"))
                  document.documentElement.dataset.audioPlayed = "yes";
              };
              Object.defineProperty(navigator, "webdriver", { value: false });
              const start = AudioBufferSourceNode.prototype.start;
              AudioBufferSourceNode.prototype.start = function (...args) {
                if (
                  this.context.state === "running" &&
                  this.buffer
                    ?.getChannelData(0)
                    .some((x) => Math.abs(x) > 0.001)
                )
                  document.documentElement.dataset.cues =
                    (document.documentElement.dataset.cues || "") +
                    Math.round(this.buffer.duration * 1000) +
                    ",";
                return start.apply(this, args);
              };
            });
            await page.route("**/*", (r) => {
              const url = new URL(r.request().url());
              if (url.hostname !== "localhost") return r.abort();
              if (url.pathname.includes("/flags/"))
                return r.fulfill({
                  json: {
                    featureFlags: {
                      "mini-lesson-onboarding": "test",
                      "first-level-test": "control",
                      "drag-and-drop-for-higher-levels": "test",
                      "onboarding-skip-starting-point": short
                        ? "test"
                        : "control",
                      "onboarding-island-graphics": "control",
                    },
                    featureFlagPayloads: {},
                  },
                });
              if (url.pathname === "/api/onboarding/tts") {
                spoken.push(r.request().postDataJSON().text);
                return r.fulfill({ json: { audioContent } });
              }
              if (url.pathname === "/api/onboarding/progress")
                return r.fulfill({
                  json: {
                    account: { kind: "user", firstName: "Test" },
                    progress: null,
                  },
                });
              if (
                url.pathname.startsWith("/api/") ||
                url.pathname.startsWith("/local-analytics/")
              )
                return r.fulfill({ json: {} });
              return r.continue();
            });
            const id = (key: string) => page.getByTestId(key);
            const click = async (key: string) => id(key).click();
            async function check(moment: string) {
              expect(
                await page.evaluate(() => document.documentElement.scrollWidth),
                moment,
              ).toBeLessThanOrEqual(width);
              if (process.env.ISLAND_REVIEW_DIR)
                await page.waitForTimeout(1000);
              if (process.env.ISLAND_REVIEW_DIR)
                await page.screenshot({
                  path:
                    process.env.ISLAND_REVIEW_DIR +
                    "/" +
                    width +
                    "-" +
                    (short ? "short" : "standard") +
                    "-" +
                    tier +
                    "-" +
                    moment +
                    ".png",
                  fullPage: true,
                });
            }
            await page.goto("/onboarding/journey");
            await expect(id("island-route")).toBeVisible({ timeout: 15000 });
            for (const key of [
              "goal-work",
              "continue",
              "interest-meetings",
              "continue",
              "level-few_words",
              "continue",
            ])
              await click(key);
            const marker = ["", "大家", "会", "能", "或者", "除了"][tier - 1];
            for (const band of ["basic", "advanced"]) {
              await expect(id("onboarding-step")).toHaveAttribute(
                "data-step",
                "vocab_" + band,
              );
              const word = id("vocab-word-assessment-v2-" + marker);
              if (marker && (await word.isVisible())) await word.click();
              else await click("vocab-none-known");
              await click("vocab-continue");
            }
            for (const key of [
              "experience-on_and_off",
              "continue",
              "pain-stay_quiet",
              "continue",
              "timing-ongoing",
              "continue",
              "learning-pain-not_relevant",
              "continue",
            ])
              await click(key);
            await expect(id("reassurance")).toBeVisible();
            await click("social-proof-continue");
            for (const key of ["minutes-10", "days-5", "continue"])
              await click(key);
            await expect(id("island-catch")).toBeVisible();
            await expect(id("route-chart")).toHaveAttribute("data-stage", "3", {
              timeout: 13000,
            });
            expect(
              await page.locator("html").getAttribute("data-cues"),
            ).toMatch(/1[45-7]\d\d,/);
            await click("reflect-confirm");
            await advanceLesson(page, "intro");
            const root = id("first-lesson");
            const standardId =
              (tier <= 2 ? "budget-v1-" : "conversation-v3-") +
              tier +
              "-work-0";
            await expect(root).toHaveAttribute(
              "data-lesson-id",
              short ? "short-v1-" + tier + "-work" : standardId,
            );
            await expect(id("lesson-greeting")).toBeVisible();
            await check("intro");
            await advanceLesson(page, "complete");
            await expect(
              id("lesson-complete").getByTestId("island-prize"),
            ).toBeAttached();
            await check("complete");
            expect(spoken.length).toBeGreaterThan(0);
            expect(
              spoken.filter((text) => !isOnboardingAudioTarget(text)),
            ).toEqual([]);
            await expect(page.locator("html")).toHaveAttribute(
              "data-audio-played",
              "yes",
            );
            await expect(
              page.getByText(/Audio is unavailable here/),
            ).toHaveCount(0);
            await click("lesson-to-commitment");
            await expect(id("commitment-lesson-note")).toBeVisible();
            await click("commitment-cta");
            await expect(id("letter-ink")).toHaveText("确认");
            await expect(id("sealed-envelope")).toHaveCSS("opacity", "1");
            await expect(id("conversation-paywall")).toBeVisible({
              timeout: 9500,
            });
            await expect(id("island-send")).toHaveCount(0);
            await check("offer");
            expect(errors).toEqual([]);
          },
        );
  });
