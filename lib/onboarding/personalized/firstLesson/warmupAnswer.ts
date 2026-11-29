import type {WritingPractice} from "@/lib/lessons/curriculum";
type Warmup = NonNullable<WritingPractice["warmup"]>;
export function acceptedWarmupSentence(warmup:Warmup, slots:(number|null)[]) {
 if(slots.length!==warmup.answers.length || slots.some(n=>n===null) || new Set(slots).size!==slots.length)return null;
 if(slots.every((token,index)=>token===index))return warmup.sentence;
 return warmup.alternatives?.find(alternative=>alternative.order.length===slots.length&&alternative.order.every((token,index)=>token===slots[index]))?.sentence??null;
}
