"use client";
import {useEffect,useRef,useState} from "react";
import type {JourneyWriting as WritingTask} from "@/lib/journey/teaching/types";
import type {JourneyWritingGrade} from "@/lib/journey/teaching/writingGrader";
import {JourneyButton,JourneyTextButton,JourneyFeedback} from "./JourneyLessonUI";
import styles from "./JourneyActivities.module.css";
export default function JourneyWriting({islandId,stepId,practice,value,onChange,onComplete}: {
 islandId:string;stepId:string;practice:WritingTask;value:string;onChange:(value:string)=>void;onComplete:()=>void;
}) {
 const [grade,setGrade]=useState<JourneyWritingGrade|null>(null),[busy,setBusy]=useState(false),[hint,setHint]=useState(false);
 const request=useRef<AbortController|null>(null),answer=useRef(value);answer.current=value;
 useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);
 const check=async()=>{
  if(grade?.status==="correct"){onComplete();return;}
  if(request.current||!value.trim())return;
  const controller=new AbortController();request.current=controller;
  const submitted=value;setBusy(true);setGrade(null);
  const timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await fetch(`/api/topic-islands/${encodeURIComponent(islandId)}/lesson-writing`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({stepId,answer:submitted}),signal:controller.signal});
   const data=await response.json().catch(()=>null);
   if(request.current!==controller||answer.current!==submitted)return;
   if(!response.ok||!["correct","retry"].includes(data?.status)||typeof data.feedback!=="string")throw new Error();
   setGrade({status:data.status,feedback:data.feedback});
  }catch{if(request.current===controller)setGrade({status:"unavailable",feedback:"We couldn’t check your answer just now. Please try again."});}
  finally{clearTimeout(timeout);if(request.current===controller){request.current=null;setBusy(false);}}
 };
 return <section data-testid="journey-writing">
  <h2 className={styles.title}>{practice.prompt}</h2>
  <label className={styles.writingLabel} htmlFor="journey-writing-answer"><span>Your reply</span><span className={styles.counter}>{`${value.length} / 600`}</span></label>
  <textarea id="journey-writing-answer" data-testid="writing-answer" className={styles.answer} lang="zh-CN" value={value} maxLength={600} placeholder="Write your answer in Mandarin." onChange={event=>{
    request.current?.abort();request.current=null;setBusy(false);setGrade(null);answer.current=event.target.value;onChange(event.target.value);
  }}/>
  <JourneyTextButton aria-expanded={hint} onClick={()=>setHint(current=>!current)}>{hint?"Hide hint":"Show hint"}</JourneyTextButton>
  {hint&&<p className={styles.hint}>{practice.hint}</p>}
  {grade&&<JourneyFeedback correct={grade.status==="correct"}>{grade.feedback}</JourneyFeedback>}
  <JourneyButton data-testid="writing-check" disabled={busy||!value.trim()} onClick={()=>void check()}>{busy?"Checking your answer…":grade?.status==="correct"?"Continue":grade?.status==="unavailable"?"Try again":"Check my answer"}</JourneyButton>
 </section>;
}
