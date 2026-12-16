"use client";
import {useTileMotion} from "./useTileMotion";
import {WarmupSpeaking} from "./WarmupSpeaking";
import {pinyin} from "pinyin-pro";
import {useState} from "react";
import type {WritingPractice} from "@/lib/lessons/curriculum";
import {CARD_BORDER,GREEN,MUTED,NAVY,PrimaryButton,SKY_PALE} from "../ui";
import {useLessonSpeech} from "./lessonSpeech";
import {celebrateCorrectAnswer} from "./CorrectCelebration";
import {Feedback} from "./LessonActivities";

import {acceptedWarmupSentence} from "@/lib/onboarding/personalized/firstLesson/warmupAnswer";
type Draft={slots:(number|null)[];phase:"fill"|"say"};
function readDraft(value:string,warmup:NonNullable<WritingPractice["warmup"]>):Draft {
 const count=warmup.answers.length;
 try {
  const raw=JSON.parse(value),seen=new Set<number>();
  const slots=Array.from({length:count},(_,i)=>{
   const n=raw?.slots?.[i];
   if(!Number.isInteger(n)||n<0||n>=count||seen.has(n))return null;
   seen.add(n);return n as number;
  });
  return {slots,phase:raw?.phase==="say"&&acceptedWarmupSentence(warmup,slots)?"say":"fill"};
 }catch{return {slots:Array(count).fill(null),phase:"fill"};}
}
/** A scaffold followed by optional, genuinely assessed pronunciation before the open reply. */
export function SentenceWarmup({practice,value,onChange,onMistake,onUnavailable,ensureSession}:{practice:WritingPractice;ensureSession?:()=>Promise<boolean>;value:string;onChange:(value:string)=>void;onMistake:()=>void;onUnavailable:()=>void}) {
  const motion=useTileMotion<HTMLElement>();
  const say=useLessonSpeech();
 const warmup=practice.warmup!;
 const draft=readDraft(value,warmup),[retry,setRetry]=useState(false);
 const [showPinyin,setShowPinyin]=useState(false),[showEnglish,setShowEnglish]=useState(false);
 const sentence=acceptedWarmupSentence(warmup,draft.slots)??warmup.sentence;
 const support=<div className="mt-2 flex flex-wrap justify-end gap-4"><button type="button" className="min-h-11 text-xs font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{color:MUTED,outlineColor:GREEN}} aria-expanded={showPinyin} onClick={()=>setShowPinyin(v=>!v)}>{showPinyin?"Hide pinyin":"Show pinyin"}</button><button type="button" className="min-h-11 text-xs font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{color:MUTED,outlineColor:GREEN}} aria-expanded={showEnglish} onClick={()=>setShowEnglish(v=>!v)}>{showEnglish?"Hide English":"Show English"}</button></div>;
 const save=(next:Draft)=>{setRetry(false);onChange(JSON.stringify(next));};
 const place=(token:number,slot:number)=>{
  if(draft.phase!=="fill"||!Number.isInteger(token)||token<0||token>=warmup.answers.length)return;
  if(draft.slots[slot]===token)return;
  motion.move("warmup-word-"+token,"warmup-slot-"+slot);
  const slots=draft.slots.map(n=>n===token?null:n);slots[slot]=token;save({...draft,slots});
 };
 const check=()=>{
  if(acceptedWarmupSentence(warmup,draft.slots)){motion.cue?.("win");celebrateCorrectAnswer();save({...draft,phase:"say"});say(sentence.hanzi,onUnavailable);}
  else {setRetry(true);onMistake();}
 };
 return <section ref={motion.root} data-testid="sentence-warmup" aria-label="Guided sentence practice">
  {draft.phase==="fill" ? <>
   <h3 className="text-xl font-bold" style={{color:NAVY}}>Try the pattern first</h3>
   <p className="mt-2 text-sm leading-relaxed" style={{color:MUTED}}>Drag the words into the gaps, or tap them in order. Tap a filled gap to undo.</p>
   {support}
   {showEnglish&&<p className="mt-2 text-sm" style={{color:MUTED}}>{sentence.meaning}</p>}
   <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl p-4 text-xl font-semibold leading-loose" style={{background:SKY_PALE,color:NAVY}} aria-label="Sentence with gaps">
    {warmup.fragments.map((fragment,i)=><span key={i} className="contents">{fragment&&<span className="inline-flex flex-col"><span lang="zh-CN">{fragment}</span>{showPinyin&&<span className="text-xs font-normal leading-relaxed" style={{color:MUTED}}>{pinyin(fragment)}</span>}</span>}{i<warmup.answers.length&&<button type="button" data-testid={`warmup-slot-${i}`} aria-label={`Gap ${i+1}${draft.slots[i]!==null?`: ${warmup.answers[draft.slots[i]!].hanzi}; tap to remove`:""}`} onClick={()=>save({...draft,slots:draft.slots.map((n,j)=>j===i?null:n)})} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const raw=e.dataTransfer.getData("application/x-lingo-warmup");if(/^\d+$/.test(raw))place(Number(raw),i);}} className="min-h-12 min-w-20 rounded-xl border-2 border-dashed px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{borderColor:CARD_BORDER,background:"white",outlineColor:GREEN}}><span lang="zh-CN">{draft.slots[i]===null?"…":warmup.answers[draft.slots[i]!].hanzi}</span>{showPinyin&&draft.slots[i]!==null&&<span className="block text-xs font-normal leading-relaxed" style={{color:MUTED}}>{warmup.answers[draft.slots[i]!].pinyin}</span>}</button>}</span>)}
   </div>
   <div className="mt-4 flex flex-wrap gap-2" aria-label="Words for the gaps">{warmup.answers.map((_,i)=>(i+1)%warmup.answers.length).map(i=>{
    const word=warmup.answers[i],used=draft.slots.includes(i);
    return <button key={word.id} type="button" draggable={!used} disabled={used} data-testid={`warmup-word-${i}`} onDragStart={e=>{e.dataTransfer.setData("application/x-lingo-warmup",String(i));e.dataTransfer.effectAllowed="move";}} onClick={()=>{const slot=draft.slots.indexOf(null);if(slot>=0)place(i,slot);}} className="min-h-12 rounded-xl border-2 bg-white px-4 py-2 text-center disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{borderColor:CARD_BORDER,color:GREEN,outlineColor:GREEN}}><span className="block text-lg font-semibold" lang="zh-CN">{word.hanzi}</span>{showPinyin&&<span className="block text-xs" style={{color:MUTED}}>{word.pinyin}</span>}</button>;
   })}</div>
   {retry&&<Feedback>Not quite. Check where each expression belongs and try again.</Feedback>}
   <PrimaryButton className="mt-5" data-testid="warmup-check" disabled={draft.slots.some(n=>n===null)} onClick={check}>Check my sentence</PrimaryButton>
  </> : <>
   <h3 className="text-xl font-bold" style={{color:NAVY}}>Now say it aloud</h3>
   <div className="mt-4 rounded-2xl p-4" style={{background:SKY_PALE}}><p lang="zh-CN" className="text-xl font-semibold leading-relaxed">{sentence.hanzi}</p>{showPinyin&&<p className="mt-2 text-sm leading-relaxed" style={{color:MUTED}}>{sentence.pinyin}</p>}{showEnglish&&<p className="mt-2 text-sm">{sentence.meaning}</p>}</div>
   {support}
   <WarmupSpeaking phrase={sentence} ensureSession={ensureSession} onComplete={()=>onChange("ready")} onUnavailable={onUnavailable}/>

  </>}
 </section>;
}
