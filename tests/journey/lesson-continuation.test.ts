import { test } from "node:test";
import assert from "node:assert/strict";
import { continueJourneyLesson, journeyLessonContinuation } from "../../lib/journey/lessonContinuation";

test("next lesson is the earliest unfinished teaching island, not optional checkpoints", () => {
  assert.deepEqual(journeyLessonContinuation([
    { step_order: 201, completed_at: null }, { step_order: 102, completed_at: null },
    { step_order: 3, completed_at: null }, { step_order: 2, completed_at: null }, { step_order: 1, completed_at: "done" },
  ]), { journeyCompleted: false, nextIslandOrder: 2 });
  assert.deepEqual(journeyLessonContinuation([{ step_order: 1, completed_at: "done" }, { step_order: 102, completed_at: null }]), { journeyCompleted: true, nextIslandOrder: null });
  assert.throws(() => journeyLessonContinuation([]));
});
const context = { journeyId: "journey", journeyIslandId: "node", order: 1 };
function mock(...replies: Array<[number, unknown]>) {
  const calls: Array<{url: string;body: unknown}> = [];
  const fetcher = (async (url, options) => {
    calls.push({url: String(url), body: JSON.parse(String(options?.body))});
    const reply = replies.shift();
    assert.ok(reply, "Unexpected extra request");
    return new Response(JSON.stringify(reply[1]), {status: reply[0]});
  }) as typeof fetch;
  return { calls, fetcher };
}
test("completion is confirmed before starting and opening the next lesson", async () => {
  const {calls,fetcher}=mock([200,{journeyCompleted:false,nextIslandOrder:2}],[200,{islandId:"next-island"}]);
  assert.equal(await continueJourneyLesson(context,"/app",fetcher),"/app/topic-islands/next-island/learn/preparing?journeyFirst=1");
  assert.deepEqual(calls,[{url:"/api/journey/journey/complete",body:{journeyIslandId:"node"}},{url:"/api/journey/journey/start-island",body:{order:2}}]);
});
test("last lesson opens new journey setup without starting another island; HSK uses curriculum", async () => {
  for(const base of ["/app","/hsk/app"]){
    const {calls,fetcher}=mock([200,{journeyCompleted:true,nextIslandOrder:null}]);
    assert.equal(await continueJourneyLesson({...context,order:5},base,fetcher),base==="/app"?"/app/journey/create":"/hsk/app/journey");
    assert.equal(calls.length,1);
  }
});
test("failed completion never starts another island, and failed generation remains retryable", async () => {
  const failed=mock([503,{error:"Could not save progress"}]);
  await assert.rejects(()=>continueJourneyLesson(context,"/app",failed.fetcher),/Could not save progress/);
  assert.equal(failed.calls.length,1);
  const retry=mock([200,{journeyCompleted:false,nextIslandOrder:2}],[503,{error:"Try again"}]);
  await assert.rejects(()=>continueJourneyLesson(context,"/app",retry.fetcher),/Try again/);
});
test("invalid completion responses cannot route back into the same lesson", async () => {
  for(const order of [undefined,0,1,6]){
    const {calls,fetcher}=mock([200,{journeyCompleted:false,nextIslandOrder:order}]);
    await assert.rejects(()=>continueJourneyLesson(context,"/app",fetcher));
    assert.equal(calls.length,1);
  }
});
