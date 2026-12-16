import {test} from "node:test";
import assert from "node:assert/strict";
import {playJourneyAudio} from "../../lib/journey/teaching/audio";
import {stopTextToSpeech,clearAudioCache} from "../../lib/utils/tts";
test("generated journey phrases use regular authenticated speech with timeout, never guest allow-lists",async()=>{
 const fetch=globalThis.fetch,Audio=globalThis.Audio;
 let ended:(()=>void)|null=null,played=0;
 class FakeAudio{currentTime=0;onended:(()=>void)|null=null;constructor(_src:string){}pause(){}async play(){played++;ended=()=>this.onended?.();}}
 try{
  globalThis.Audio=FakeAudio as unknown as typeof Audio;
  globalThis.fetch=(async(url,options)=>{
   assert.equal(url,"/api/tts");assert.ok(options?.signal);
   assert.equal(JSON.parse(String(options?.body)).text,"除了工作以外，我还喜欢读书。");
   return Response.json({audioContent:btoa("audio")});
  }) as typeof fetch;
  let finished=false;await playJourneyAudio("除了工作以外，我还喜欢读书。",()=>{finished=true;});
  assert.equal(played,1);assert.equal(finished,false);(ended as unknown as ()=>void)();assert.equal(finished,true);
  globalThis.fetch=(async()=>Response.json({error:"Temporary outage"},{status:503})) as typeof fetch;
  await assert.rejects(()=>playJourneyAudio("另一句生成的句子"),/Temporary outage/);
 }finally{stopTextToSpeech();clearAudioCache();globalThis.fetch=fetch;globalThis.Audio=Audio;}
});
