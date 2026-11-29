import type {WritingPractice} from "@/lib/lessons/curriculum";
const clean=(text:string)=>text.replace(/[，。！？、；：,.!?;:\s]/g,"");
export function dragReplyChunks(practice:WritingPractice):string[] {
 // Keep taught vocabulary/grammar intact, and segment the surrounding language into words.
 const protectedWords=Array.from(new Set([...practice.required,...(practice.task?.words?.map(word=>word.hanzi)??[])]))
  .map(clean).filter(Boolean).sort((a,b)=>b.length-a.length);
 const text=clean(practice.sample.hanzi),chunks:string[]=[];
 const segmenter=new Intl.Segmenter("zh-CN",{granularity:"word"});
 let cursor=0;
 while(cursor<text.length){
  const taught=protectedWords.find(word=>text.startsWith(word,cursor));
  if(taught){chunks.push(taught);cursor+=taught.length;continue;}
  let end=cursor+1;
  while(end<text.length&&!protectedWords.some(word=>text.startsWith(word,end)))end++;
  chunks.push(...Array.from(segmenter.segment(text.slice(cursor,end)),part=>part.segment).filter(Boolean));
  cursor=end;
 }
 return chunks;
}
export function acceptedDragReply(practice:WritingPractice,order:unknown){
 const chunks=dragReplyChunks(practice);
 if(!Array.isArray(order)||order.length!==chunks.length||new Set(order).size!==chunks.length||!order.every(n=>Number.isInteger(n)&&n>=0&&n<chunks.length))return null;
 const text=order.map(n=>chunks[n]).join("");
 return [practice.sample,...(practice.dragAlternatives??[]),...(practice.warmup?.alternatives?.map(a=>a.sentence)??[])].find(phrase=>clean(phrase.hanzi)===clean(text))??null;
}
