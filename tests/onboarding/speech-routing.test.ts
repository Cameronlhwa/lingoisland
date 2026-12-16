import { test, mock } from "node:test";
import assert from "node:assert/strict";
import {
  say,
  sayJourney,
} from "../../components/Onboarding/personalized/firstLesson/lessonSpeech";
import { isOnboardingAudioTarget } from "../../lib/onboarding/personalized/firstLesson/audioTargets";
test("generated journey words use ordinary TTS, guest failures stay restricted and signal the written fallback", async () => {
  const word = "财务报销单据";
  assert.equal(isOnboardingAudioTarget(word), false);
  const requests: string[] = [];
  const stub = mock.method(globalThis, "fetch", async (url: string) => {
    requests.push(url);
    return new Response("{}", { status: 400 });
  });
  try {
    for (const play of [sayJourney, say]) {
      await new Promise<void>((resolve) => play(word, resolve));
    }
    assert.deepEqual(requests, ["/api/tts", "/api/onboarding/tts"]);
  } finally {
    stub.mock.restore();
  }
});
