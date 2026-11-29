import { test } from "node:test";
import assert from "node:assert/strict";
import { playTextToSpeech, stopTextToSpeech, clearAudioCache } from "../lib/utils/tts";

test("Google audio calls the endpoint, reports completion, and cancels pending playback", async () => {
 const originalFetch = globalThis.fetch;
 const originalAudio = globalThis.Audio;
 const played: FakeAudio[] = [];
 class FakeAudio {
  currentTime = 0;
  onended: (() => void) | null = null;
  constructor(public src: string) {}
  async play() { played.push(this); }
  pause() {}
 }
 globalThis.Audio = FakeAudio as unknown as typeof Audio;
 let complete = 0;
 try {
  globalThis.fetch = (async (url, options) => {
   assert.equal(url, "/api/tts");
   assert.deepEqual(JSON.parse(options?.body as string), {text:"你好", rate:0.8});
   return Response.json({audioContent:btoa("audio")});
  }) as typeof fetch;
  await playTextToSpeech("你好", 0.8, () => complete++);
  assert.equal(played.length, 1);
  assert.equal(complete, 0);
  played[0].onended?.();
  assert.equal(complete, 1);
  let release!: (value: Response) => void;
  globalThis.fetch = (() => new Promise<Response>(resolve => {release=resolve;})) as typeof fetch;
  const pending = playTextToSpeech("再见");
  stopTextToSpeech();
  release(Response.json({audioContent:btoa("audio")}));
  await pending;
  assert.equal(played.length, 1);
 } finally {
  stopTextToSpeech(); clearAudioCache();
  globalThis.fetch = originalFetch;
  globalThis.Audio = originalAudio;
 }
});
