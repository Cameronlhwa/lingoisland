"use client";
import tileStyles from "./SentenceTiles.module.css";
import {useState,type ReactNode} from "react";
import {pinyin} from "pinyin-pro";
import type {WritingPractice} from "@/lib/lessons/curriculum";
import {CARD_BORDER,GREEN,MUTED,SKY_PALE,PrimaryButton,TextButton} from "../ui";
import {Feedback} from "./LessonActivities";
import {say} from "./lessonSpeech";
import {dragReplyChunks,dragReplyPlans,dragReplyDraft,acceptedDragReply} from "@/lib/onboarding/personalized/firstLesson/dragReply";

export function DragReply({practice,value,onChange,onComplete,onMistake,onUnavailable,children}:{practice:WritingPractice;value:string;onChange:(value:string)=>void;onComplete:()=>void;onMistake:()=>void;onUnavailable:()=>void;children:ReactNode}) {
 const plans=dragReplyPlans(practice),draft=dragReplyDraft(practice,value),planIndex=draft.planIndex;
 const chunks=dragReplyChunks(practice,planIndex),selected=draft.order;
 const [status,setStatus]=useState<"editing"|"retry"|"correct">("editing"),[showPinyin,setShowPinyin]=useState(false),[hint,setHint]=useState(false);
 const save=(order:number[])=>{if(status==="correct")return;setStatus("editing");onChange(JSON.stringify({version:3,planIndex,signature:JSON.stringify(chunks),order}));};
 const place=(index:number,at=selected.length)=>{
  if(!Number.isInteger(index)||index<0||index>=chunks.length)return;
  const order=selected.filter(n=>n!==index);order.splice(Math.min(at,order.length),0,index);save(order);
 };
 const drop=(event:React.DragEvent,at?:number)=>{event.preventDefault();event.stopPropagation();const raw=event.dataTransfer.getData("application/x-lingo-reply");if(/^\d+$/.test(raw))place(Number(raw),at);};
 const check=()=>{
  if(status==="correct"){onComplete();return;}
  const phrase=acceptedDragReply(practice,selected,planIndex);
  if(phrase){setStatus("correct");say(phrase.hanzi,onUnavailable);}else{setStatus("retry");onMistake();}
 };
 const tile=(index:number,inAnswer:boolean,position?:number)=><button type="button" key={index} data-testid={`drag-reply-${inAnswer?"selected":"word"}-${index}`} draggable={status!=="correct"} disabled={status==="correct"} onDragStart={e=>{e.dataTransfer.setData("application/x-lingo-reply",String(index));e.dataTransfer.effectAllowed="move";}} onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,position)} onClick={()=>inAnswer?save(selected.filter(n=>n!==index)):place(index)} className={`${tileStyles.tile} border-2 bg-white disabled:opacity-70`} style={{borderColor:CARD_BORDER,color:GREEN}}><span lang="zh-CN" className={`${tileStyles.text} font-semibold`}>{chunks[index]}</span>{showPinyin&&<span className={tileStyles.pinyin} style={{color:MUTED}}>{pinyin(chunks[index])}</span>}</button>;
 return <section className={tileStyles.workbench} data-testid="drag-reply">
  {children}
  {plans.length>1&&<TextButton disabled={status==="correct"} onClick={()=>{setStatus("editing");const next=(planIndex+1)%plans.length;onChange(JSON.stringify({version:3,planIndex:next,signature:JSON.stringify(plans[next].chunks),order:[]}));}}>Swap the two ideas</TextButton>}
  <p className="mb-3 text-sm" style={{color:MUTED}}>Build a reply by dragging the phrases into order, or tapping them. Tap a phrase in your reply to remove it.</p>
  <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">Your reply</h3><button type="button" className="min-h-11 text-xs underline" onClick={()=>setShowPinyin(v=>!v)} aria-expanded={showPinyin}>{showPinyin?"Hide pinyin":"Show pinyin"}</button></div>
  <div data-testid="drag-reply-answer" aria-label="Your sentence" onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e)} className={`${tileStyles.tray} rounded-2xl border-2 border-dashed`} style={{borderColor:CARD_BORDER,background:SKY_PALE}}>{selected.length?selected.map((index,position)=>tile(index,true,position)):<span className="text-sm" style={{color:MUTED}}>Drop the phrases here</span>}</div>
  <div aria-label="Sentence phrases" className={`${tileStyles.bank} mt-3`}>{chunks.map((_,i)=>(i+1)%chunks.length).filter(i=>!selected.includes(i)).map(index=>tile(index,false))}</div>
  {status!=="editing"&&<Feedback correct={status==="correct"}>{status==="correct"?"That’s a complete reply!":"Not quite. Check the sentence order and try again."}</Feedback>}
  <TextButton className="mt-2" onClick={()=>setHint(v=>!v)} aria-expanded={hint}>{hint?"Hide hint":"Show hint"}</TextButton>
  {hint&&<p className="mt-2 text-sm" style={{color:MUTED}}>{practice.hint}</p>}
  <PrimaryButton data-testid="drag-reply-check" className="mt-3" disabled={selected.length!==chunks.length} onClick={check}>{status==="correct"?"Continue":"Check my answer"}</PrimaryButton>
 </section>;
}
