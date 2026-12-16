"use client";
import {reviewScoringEnabled} from "@/lib/testing/reviewRecording";
import {usePathname} from "next/navigation";
import {useCallback,useEffect,useRef,useState} from "react";
import RecordButton,{type ScoreResult} from "@/components/app/Pronunciation/RecordButton";
import PronunciationFeedback from "@/components/app/Pronunciation/PronunciationFeedback";
import {scoreNumber,parsePronunciationPieces} from "@/lib/onboarding/personalized/firstLesson/pronunciationResults";
import type {LessonPhrase} from "@/lib/onboarding/personalized/firstLesson/types";
import {SecondaryButton,TextButton,MUTED} from "../ui";
import {useLessonSpeech} from "./lessonSpeech";

export function WarmupSpeaking({phrase,ensureSession,onComplete,onUnavailable}:{phrase:LessonPhrase;ensureSession?:()=>Promise<boolean>;onComplete:()=>void;onUnavailable:()=>void}) {
 const path=usePathname();
 const review=process.env.NODE_ENV==="development" && path==="/local-review";
 const playbackOnly=review && !reviewScoringEnabled();
 const [failed,setFailed]=useState<Blob|null>(null);
 const [retry,setRetry]=useState<Blob|null>(null);
 const say=useLessonSpeech();
 const [result,setResult]=useState<ScoreResult|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[audioUrl,setAudioUrl]=useState<string|null>(null);
 const audio=useRef<string|null>(null),request=useRef<AbortController|null>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;request.current?.abort();if(audio.current)URL.revokeObjectURL(audio.current);};},[]);
 const scoreAudio=useCallback(async(blob:Blob):Promise<ScoreResult>=>{
  setError("");const controller=new AbortController();request.current?.abort();request.current=controller;
  let authTimer:ReturnType<typeof setTimeout>|undefined;
  const timer=setTimeout(()=>controller.abort(),40000);
  try {
   const authenticated=await Promise.race([ensureSession?ensureSession():Promise.resolve(true),new Promise<boolean>(resolve=>{authTimer=setTimeout(()=>resolve(false),6000);})]);
   if(!authenticated||controller.signal.aborted)throw Error("Your assessment session could not start. Please try again.");
   const body=new FormData();body.append("targetText",phrase.hanzi.replace(/[，。！？、\s]/g,""));body.append("audio",blob,"sentence.wav");
   const response=await fetch("/api/onboarding/pronunciation",{method:"POST",body,signal:controller.signal});
   const data=await response.json().catch(()=>null),overall=scoreNumber(data?.overall);
   if(!response.ok||data?.status!=="ok"||overall===null)throw Error("Your recording wasn’t graded. Please try again, or continue without recording.");
   const characters=parsePronunciationPieces(data.characters).map(p=>({...p,citationPinyin:null,citationTone:null,sandhiApplied:false,phonemes:[]}));
   return {attemptId:crypto.randomUUID(),overallScore:overall,characters,weakSyllables:[]};
  } catch(cause) {
   if(controller.signal.aborted)throw Error("Pronunciation grading timed out. Your recording wasn’t graded; please try again.");
   if(cause instanceof Error && cause.message.startsWith("Your "))throw cause;
   throw Error("Your recording wasn’t graded. Please try again, or continue without recording.");
  } finally {clearTimeout(timer);if(authTimer)clearTimeout(authTimer);if(request.current===controller)request.current=null;}
 },[ensureSession,phrase.hanzi]);
 return <div className="mt-4" data-testid="warmup-speaking">
  {!result&&<><p className="mb-4 text-sm leading-relaxed" style={{color:MUTED}}>{playbackOnly?"Local practice only. Replay your voice here. Nothing is uploaded or graded.":review?"Record to send your voice to SpeechSuper for pronunciation feedback.":"Listen, then record the sentence to get pronunciation feedback."}</p><SecondaryButton disabled={busy} onClick={()=>say(phrase.hanzi,onUnavailable)}>Listen again</SecondaryButton>
   <div className="mt-4"><RecordButton playbackOnly={playbackOnly} retryBlob={retry} onRetryConsumed={()=>setRetry(null)} sessionId="onboarding-warmup" unitType="sentence" targetText={phrase.hanzi} targetPinyin={phrase.pinyin} scoreAudio={scoreAudio} onBusyChange={setBusy} onRecorded={blob=>{setFailed(null);setError("");if(audio.current)URL.revokeObjectURL(audio.current);audio.current=URL.createObjectURL(blob);setAudioUrl(audio.current);}} onScored={grade=>{if(alive.current){setError("");setResult(grade);}}} onError={failure=>{if(alive.current){setFailed(failure.audioBlob??null);setError(failure.message);}}}/></div>
  </>}
  {!result&&audioUrl&&(playbackOnly||failed)&&<audio className="mt-3 w-full" controls aria-label="Your practice recording" src={audioUrl}/>}
  {error&&<p role="alert" className="mt-3 text-sm" style={{color:MUTED}}>{error}</p>}
  {!result&&failed&&!playbackOnly&&<SecondaryButton disabled={busy||!!retry} onClick={()=>setRetry(failed)}>Retry grading this recording</SecondaryButton>}
  {result&&<div data-testid="warmup-pronunciation-result"><PronunciationFeedback result={result} recordedAudioUrl={audioUrl} mode="sentence" layout="lesson" onRetry={()=>{setResult(null);setError("");}} onContinue={onComplete} continueLabel="Try my own reply"/></div>}
  {!result&&<TextButton className="mt-3" data-testid="warmup-skip-speaking" disabled={busy} onClick={onComplete}>{audioUrl&&(playbackOnly||failed)?"Try my own reply":"Continue without recording"}</TextButton>}
 </div>;
}
