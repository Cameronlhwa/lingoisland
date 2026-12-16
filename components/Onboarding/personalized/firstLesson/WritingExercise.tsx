"use client";
import {PaintedGuide} from "../IslandMotion";
import {DragReply} from "./DragReply";
import {SentenceWarmup} from "./SentenceWarmup";
import {useLessonSpeech} from "./lessonSpeech";
import Image from "next/image";
import taskStyles from "./WritingExercise.module.css";
import {pinyin} from "pinyin-pro";
import {useEffect,useRef,useState} from "react";
import type {WritingPractice} from "@/lib/onboarding/personalized/firstLesson/curriculum";
import type {WritingGrade} from "@/lib/onboarding/personalized/firstLesson/writingGrader";
import {ConversationPrompt} from "./ConversationPrompt";
import {CARD_BORDER,GREEN,MUTED,PrimaryButton,TextButton,SKY_PALE} from "../ui";
import {writingCompletion} from "@/lib/onboarding/personalized/firstLesson/writing";
import styles from "./ConversationPrompt.module.css";
import {Feedback} from "./LessonActivities";
export type WritingContext={dragReplyVariant?:"control"|"test";tier:number;goal:string;variant:number;interestKeys:string[];lessonId:string} | {islandId:string};
export function WritingExercise({practice,value,context,stepId,onChange,onComplete,onMistake,onUnavailable,ensureSession,warmupValue="",onWarmupChange,dragValue="",onDragChange}:{practice:WritingPractice;dragValue?:string;onDragChange?:(text:string)=>void;ensureSession?:()=>Promise<boolean>;warmupValue?:string;onWarmupChange?:(text:string)=>void;value:string;context:WritingContext;stepId:string;onChange:(text:string)=>void;onComplete:()=>void;onMistake:(id:string)=>void;onUnavailable:()=>void}){
  const say=useLessonSpeech();
 const [result,setResult]=useState<WritingGrade|null>(null),[busy,setBusy]=useState(false),[showHint,setShowHint]=useState(false);
 const [showPinyin,setShowPinyin]=useState(false),[showMeaning,setShowMeaning]=useState(false);
 const facts=practice.task?.combineFacts;
 const question=facts?{hanzi:facts.map(fact=>fact.hanzi).join(""),pinyin:facts.map(fact=>fact.pinyin).join(" "),meaning:facts.map(fact=>fact.meaning).join(" ")}:practice.task?.question;
 const completion=practice.completion ? {...practice.completion,reply:practice.prompt} : writingCompletion(practice.prompt);
 const fragment=completion && value.startsWith(completion.prefix) ? value.slice(completion.prefix.length, completion.suffix && value.endsWith(completion.suffix) ? -completion.suffix.length : undefined) : value;
 const change=(text:string)=>{requestRef.current?.abort();requestRef.current=null;setBusy(false);setResult(null);onChange(completion && text ? `${completion.prefix}${text}${completion.suffix}` : text);};
 const requestRef=useRef<AbortController|null>(null);
 useEffect(()=>()=>{requestRef.current?.abort();requestRef.current=null;},[]);
 const check=async()=>{
  if(result?.status==="correct"){onComplete();return;}
  if(requestRef.current||!(completion?fragment:value).trim())return;
  const controller=new AbortController();requestRef.current=controller;setBusy(true);setResult(null);
  const timer=setTimeout(()=>controller.abort(),20000);
  try{
   if(process.env.NODE_ENV==="development" && location.pathname==="/local-review")throw Error("Offline preview");
   const response=await fetch("islandId" in context ? `/api/topic-islands/${encodeURIComponent(context.islandId)}/lesson-writing` : "/api/onboarding/writing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...context,stepId,answer:value}),signal:controller.signal});
   const grade=await response.json();
   if(requestRef.current!==controller)return;
   if(!response.ok||!["correct","retry"].includes(grade.status)||typeof grade.feedback!=="string")throw Error("Unavailable");
   setResult(grade);
   if(grade.status==="correct")setShowHint(false);
   if(grade.status==="retry"){setShowHint(true);onMistake("writing");}
  }catch{if(requestRef.current===controller)setResult({status:"unavailable",feedback:"We couldn’t check your answer just now. Please try again."});}
  finally{clearTimeout(timer);if(requestRef.current===controller){requestRef.current=null;setBusy(false);}}
 };
 if(practice.warmup && warmupValue!=="ready") return <SentenceWarmup ensureSession={ensureSession} practice={practice} value={warmupValue} onChange={text=>onWarmupChange?.(text)} onMistake={()=>onMistake("sentence-warmup")} onUnavailable={onUnavailable}/>;
 const suggestedWords=practice.task?.words ?? practice.required.map(hanzi=>({hanzi,meaning:""}));
 const wordBank = suggestedWords.length > 0 && <section className="mt-4" aria-label="Words you might need"><p className="mb-2 text-xs font-semibold" style={{color:MUTED}}>Words you might need:</p><div className={taskStyles.words} aria-label="Words to use">{suggestedWords.map(({hanzi:word,meaning})=>{
  return <span key={word} className="rounded-xl px-3 py-2 text-sm font-semibold" style={{background:SKY_PALE,color:GREEN}}><span lang="zh-CN" className="block">{word}</span><span className="block text-xs font-normal" style={{color:MUTED}}>{pinyin(word)}</span>{meaning&&<span className="block text-xs font-normal" style={{color:MUTED}}>{meaning}</span>}</span>;
 })}</div></section>;
 const taskPrompt = <section aria-label="Writing task" data-testid="writing-task" className={taskStyles.task}>
  <h3 className="sr-only">{practice.task?.title ?? "Write in Mandarin"}</h3>
  <div className={`${styles.panel} ${taskStyles.panel}`}>
   <div className={`${styles.dialogue} ${taskStyles.dialogue}`}>
    <PaintedGuide alt="Huahua" className={`${styles.avatar} ${taskStyles.avatar}`}><Image src="/onboarding/huahua/04-follow-the-exchange.png" alt="Huahua" width={1254} height={1254} sizes="(max-width: 639px) 48px, 64px" className={`${styles.avatar} ${taskStyles.avatar}`}/></PaintedGuide>
    <div className={`${styles.bubble} ${taskStyles.bubble}`}>{facts?<div id="writing-task-context" data-testid="combine-facts"><p className="mb-2 text-sm font-normal" style={{color:MUTED}}>Combine these two ideas:</p><ul className="list-disc space-y-2 pl-5">{facts.map(fact=><li key={fact.hanzi}><span lang="zh-CN" className={taskStyles.question}>{fact.hanzi}</span>{showPinyin&&<p className={taskStyles.questionHelp}>{fact.pinyin}</p>}</li>)}</ul></div>:<><p id="writing-task-context" lang={question?"zh-CN":undefined} className={taskStyles.question}>{question?.hanzi ?? practice.task?.context ?? practice.prompt}</p>{question&&showPinyin&&<p className={taskStyles.questionHelp}>{question.pinyin}</p>}</>}</div>
   </div>
  </div>
  {question&&<><div className={taskStyles.controls}><button type="button" onClick={()=>say(question.hanzi,onUnavailable)}>Listen</button><button type="button" aria-expanded={showPinyin} onClick={()=>setShowPinyin(v=>!v)}>{showPinyin?"Hide pinyin":"Show pinyin"}</button><button type="button" aria-expanded={showMeaning} onClick={()=>setShowMeaning(v=>!v)}>{showMeaning?"Hide meaning":"Show meaning"}</button></div>{showMeaning&&<p className={taskStyles.questionHelp}>{question.meaning}</p>}<p className={taskStyles.guidance}>{"tier" in context && context.dragReplyVariant==="test" ? "Use the phrases below to answer Huahua." : practice.task?.instruction}</p></>}
  {!question && practice.task?.ideas && <div className={taskStyles.guidance}>{practice.task.ideas.length === 1 ? <p>{practice.task.ideas[0]} Write in Mandarin.</p> : <><p className="font-semibold">Two points you could make:</p><ol className="mt-1 list-decimal space-y-1 pl-5">{practice.task.ideas.map(idea=><li key={idea}>{idea}</li>)}</ol><p className="mt-1">You can also use two relevant ideas of your own.</p></>}</div>}
  {!question && practice.task?.pattern && practice.task.pattern !== "在我看来，…" && <p className={taskStyles.pattern}><span>Use: </span><strong>{practice.task.pattern}</strong></p>}
 </section>;
 const count = <span className="text-xs font-normal" style={{color:MUTED}}>{completion ? fragment.length : value.length} / {completion ? 600-completion.prefix.length-completion.suffix.length : 600}</span>;
 if("tier" in context && context.dragReplyVariant==="test")return <DragReply practice={practice} value={dragValue} onChange={text=>onDragChange?.(text)} onComplete={onComplete} onMistake={()=>onMistake("drag-reply")} onUnavailable={onUnavailable}>{taskPrompt}</DragReply>;
 return <div data-testid="writing-exercise">
  {completion ? <>
   {!question&&<><h3 className="mb-2 text-xl font-bold">{practice.completion ? "Complete the sentence" : "Complete the question"}</h3>
   <p id="writing-instructions" className="mb-3 text-sm" style={{color:MUTED}}>Type only the missing words in the highlighted field.</p></>}
   {practice.completion ? taskPrompt : <ConversationPrompt prompt={completion.reply} label="Huahua’s reply" onUnavailable={onUnavailable}/>}
   <div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="lesson-written-answer" className="text-sm font-semibold">{question ? "Your reply" : practice.completion ? "Your sentence" : "Your question"}</label>{count}</div>
   <div className={`${styles.completion} ${question?taskStyles.completion:""}`}>
    <div><span lang="zh-CN">{completion.prefix}</span>{question&&<span className={taskStyles.prefixHelp}>{pinyin(completion.prefix)}{completion.prefix==="我觉得"?" · I think":""}</span>}</div>
    {question ? <textarea id="lesson-written-answer" data-testid="writing-answer" lang="zh-CN" value={fragment} maxLength={600-completion.prefix.length-completion.suffix.length} aria-label="Missing words" aria-describedby={`${question?"writing-task-context":"writing-instructions"}${showHint?" writing-hint":""}`} aria-busy={busy} onChange={e=>change(e.target.value)} placeholder="Write the rest of your reply…" rows={2} className={`${styles.completionInput} ${taskStyles.fragment}`}/> : <input id="lesson-written-answer" data-testid="writing-answer" lang="zh-CN" value={fragment} maxLength={600-completion.prefix.length-completion.suffix.length} aria-label="Missing words" aria-describedby={`${question?"writing-task-context":"writing-instructions"}${showHint?" writing-hint":""}`} aria-busy={busy} onChange={e=>change(e.target.value)} placeholder="Type here…" autoComplete="off" className={styles.completionInput}/>}
    {!question&&<span lang="zh-CN">{completion.suffix}</span>}
   </div>
  </> : <>
   {taskPrompt}
   <div className="mb-2 mt-3 flex items-center justify-between gap-2"><label htmlFor="lesson-written-answer" className="text-sm font-semibold">Your reply</label>{count}</div>
   <textarea id="lesson-written-answer" data-testid="writing-answer" lang="zh-CN" value={value} maxLength={600} rows={practice.minSentences?3:2} aria-describedby={`writing-task-context${showHint?" writing-hint":""}`} aria-busy={busy} className={`${taskStyles.answer} w-full resize-y rounded-2xl border-2 bg-white px-4 py-3 text-lg leading-relaxed outline-offset-2`} style={{borderColor:CARD_BORDER,outlineColor:GREEN}} onChange={e=>change(e.target.value)} placeholder={practice.task?.pattern === "在我看来，…" ? practice.task.pattern : "Write your answer in Mandarin…"}/>
  </>}
  {wordBank}
  {result&&<Feedback correct={result.status==="correct"}>{result.feedback}</Feedback>}
  <TextButton className="mt-2" aria-expanded={showHint} aria-controls="writing-hint" onClick={()=>setShowHint(value=>!value)}>{showHint?"Hide hint":"Show hint"}</TextButton>
  {showHint&&<p id="writing-hint" data-testid="writing-hint" className="mt-3 rounded-xl p-3 text-sm leading-relaxed" style={{background:SKY_PALE,color:MUTED}}>Hint: {practice.hint}</p>}
  <PrimaryButton className="mt-3" data-testid="writing-check" disabled={busy||!(completion?fragment:value).trim()} onClick={()=>void check()}>{busy?"Checking your answer…":result?.status==="correct"?"Continue":result?.status==="unavailable"?"Try again":"Check my answer"}</PrimaryButton>
 </div>;
}
