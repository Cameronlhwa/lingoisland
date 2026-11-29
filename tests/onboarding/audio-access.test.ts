import {test,mock} from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {middleware} from "../../middleware";
import {POST} from "../../app/api/onboarding/tts/route";
import {isOnboardingAudioTarget} from "../../lib/onboarding/personalized/firstLesson/audioTargets";
import {makeBudgetCourse,type CourseTier} from "../../lib/onboarding/personalized/firstLesson/budgetCourseContent";
import type {OnboardingAnswers} from "../../lib/onboarding/personalized/flow";

test("account-free onboarding audio reaches Google, while general audio remains protected",async()=>{
 const key=process.env.GOOGLE_TTS_API_KEY;
 process.env.GOOGLE_TTS_API_KEY="test-key";
 const provider=mock.method(globalThis,"fetch",async(url:unknown)=>{
   assert.match(String(url),/^https:\/\/texttospeech.googleapis.com/);
   return Response.json({audioContent:"YXVkaW8="});
 });
 try {
  const request=new NextRequest("https://lingoisland.com/api/onboarding/tts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text:"在我看来",rate:0.8})});
  assert.equal((await middleware(request)).status,200);
  assert.equal(provider.mock.callCount(),0);
  const response=await POST(request);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{audioContent:"YXVkaW8="});
  assert.equal(provider.mock.callCount(),1);
  const invalid=new Request(request.url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text:"这是任意生成的未收录句子测试"})});
  assert.equal((await POST(invalid)).status,400);
  assert.equal(provider.mock.callCount(),1);
  provider.mock.mockImplementation(async()=>new Response(null,{status:401}));
  assert.equal((await middleware(new NextRequest("https://lingoisland.com/api/tts"))).status,401);
 } finally {provider.mock.restore(); if(key===undefined)delete process.env.GOOGLE_TTS_API_KEY;else process.env.GOOGLE_TTS_API_KEY=key;}
});

test("all six levels' authored phrases are eligible for guest audio",()=>{
 const check=(value:unknown):void=>{
  if(Array.isArray(value))value.forEach(check);
  else if(value&&typeof value==="object"){
   const row=value as Record<string,unknown>;
   if(typeof row.hanzi==="string")assert.ok(isOnboardingAudioTarget(row.hanzi),row.hanzi);
   Object.values(row).forEach(check);
  }
 };
 for(const goal of ["heritage","work","school","travel","everyday","other"] as const)
 for(const tier of [1,2,3,4,5,6] as CourseTier[])
 for(const variant of [0,1])
 for(const firstLevelVariant of ["control","test"] as const)
 check(makeBudgetCourse(tier,goal,variant,{goal:{primary:goal},interests:{keys:[]},firstLevelVariant} as unknown as OnboardingAnswers));
});
