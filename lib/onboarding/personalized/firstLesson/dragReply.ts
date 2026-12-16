import type {WritingPractice} from "@/lib/lessons/curriculum";
import type {LessonPhrase} from "./types";
const clean=(text:string)=>text.replace(/[，。！？、；：,.!?;:\s]/g,"");
export type DragReplyPlan = {phrase:LessonPhrase; chunks:string[]};
/** Explicitly authored compounds, including separately selectable alternate meanings. */
export function dragReplyPlans(practice:WritingPractice):DragReplyPlan[] {
 const phrases=[practice.sample,...(practice.dragAlternatives??[]),...(practice.warmup?.alternatives?.map(a=>a.sentence)??[])];
 const unique=phrases.filter((phrase,index)=>phrases.findIndex(p=>clean(p.hanzi)===clean(phrase.hanzi))===index);
 return unique.map(phrase=>{
  const text=clean(phrase.hanzi);
  if(text===clean(practice.sample.hanzi)&&practice.dragBuild) {
   const chunks=practice.dragBuild.order.map(id=>clean(practice.dragBuild!.chunks.find(c=>c.id===id)!.label));
   if(chunks.join("")===text)return {phrase,chunks};
  }
  const comparison=text.match(/^(.+?)比(.+?)更(.+)$/);
  if(comparison)return {phrase,chunks:[comparison[1],`比${comparison[2]}`,`更${comparison[3]}`]};
  const besides=text.match(/^(除了.+?以外)(我们还|我还)(.+)$/);
  if(besides)return {phrase,chunks:besides.slice(1)};
  const detail=text.match(/^(.+?)很(.+?)而且很(.+)$/);
  if(detail)return {phrase,chunks:[detail[1],`很${detail[2]}`,"而且",`很${detail[3]}`]};
  if(text.startsWith("在我看来"))return {phrase,chunks:["在我看来",text.slice(4)]};
  // Legacy authored replies retain complete clauses, never dictionary-word confetti.
  const chunks=phrase.hanzi.split(/[，。！？；]/).map(clean).filter(Boolean);
  return {phrase,chunks};
 });
}
export function dragReplyChunks(practice:WritingPractice,planIndex=0):string[]{return dragReplyPlans(practice)[planIndex]?.chunks??[];}
export function acceptedDragReply(practice:WritingPractice,order:unknown,planIndex=0){
 const plans=dragReplyPlans(practice),chunks=plans[planIndex]?.chunks;
 if(!chunks||!Array.isArray(order)||order.length!==chunks.length||new Set(order).size!==chunks.length||!order.every(n=>Number.isInteger(n)&&n>=0&&n<chunks.length))return null;
 const text=order.map(n=>chunks[n]).join("");
 return plans.find(plan=>clean(plan.phrase.hanzi)===text)?.phrase??null;
}
/** Version and content signature prevent older positional drafts changing meaning. */
export function dragReplyDraft(practice:WritingPractice,value:string):{planIndex:number;order:number[]} {
 try {
  const draft=JSON.parse(value),plans=dragReplyPlans(practice),plan=plans[draft.planIndex];
  if(draft.version===3&&plan&&draft.signature===JSON.stringify(plan.chunks)&&Array.isArray(draft.order)&&new Set(draft.order).size===draft.order.length&&draft.order.every((n:unknown)=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<plan.chunks.length))return {planIndex:draft.planIndex,order:draft.order};
 }catch{}
 return {planIndex:0,order:[]};
}
