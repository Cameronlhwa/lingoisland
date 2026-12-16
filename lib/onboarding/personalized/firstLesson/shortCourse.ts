import {pinyin} from "pinyin-pro";
import type {OnboardingAnswers} from "../flow";
import type {GoalKey} from "../goals";
import {makeBudgetCourse,type CourseTier,type BudgetCourse} from "./budgetCourseContent";
import {likesFirstLesson} from "./likesFirstLesson";
import type {LessonPhrase,BuildPrompt} from "./types";
const phrase=(hanzi:string,meaning:string):LessonPhrase=>({id:hanzi,hanzi,meaning,pinyin:pinyin(hanzi)});
/** One pattern, one supported build, one contextual reply. Separate IDs protect old progress. */
export function makeShortCourse(tier:CourseTier,goal:GoalKey,answers:OnboardingAnswers):BudgetCourse{
 const base=makeBudgetCourse(tier,goal,0,answers);
 const likes=likesFirstLesson(goal);
 const selected=tier===1?likes:base;
 const index=tier===4||tier===6?1:0;
 let build:BuildPrompt=tier===1?likes.build:tier===4||tier===6?base.transferBuild!:base.build;
 if(tier===2||tier===3||tier===6){
  const parts=tier===2?["我","会","说中文"]:tier===3?["我今天","能","来"]:["一方面","方便","另一方面","贵"];
  const target=tier===2?phrase("我会说中文。","I know how to speak Chinese."):tier===3?phrase("我今天能来。","I can come today."):phrase("一方面方便，另一方面贵。","On one hand it is convenient; on the other, it is expensive.");
  const chunks=parts.map((label,i)=>({id:`short-${i}`,label,pinyin:pinyin(label)}));
  build={prompt:target.meaning,result:target,chunks,order:chunks.map(c=>c.id)};
 }
 const vocabulary=tier===2?[phrase("我","I / me"),phrase("会","know how to"),phrase("说中文","speak Chinese")]:tier===3?[phrase("今天","today"),phrase("能","can, when circumstances allow"),phrase("来","come")]:tier===6?[phrase("一方面","on one hand"),phrase("另一方面","on the other hand"),phrase("方便","convenient"),phrase("贵","expensive")]:selected.match.filter(w=>build.result.hanzi.includes(w.hanzi));
 const match=vocabulary.map(w=>({...w,label:"meaning" in w?w.meaning:w.label,visual:"word"}));
 const wins=["You shared a preference in Mandarin.","You described a skill in Mandarin.","You made a plan in Mandarin.","You compared two options in Mandarin.","You combined two facts in Mandarin.","You explained a trade-off in Mandarin."];
 const explanations=["我 means I. 喜欢 means like. Keep 我喜欢 and add the thing you like.","会 goes before a learned skill. 说中文 means speak Chinese.","能 goes before an action when your schedule allows it. 今天 means today; 来 means come.","Put the first option before 比, the other after it, then 更 and a quality.","除了…以外 names the first thing. 我还 adds something else you do.","一方面 introduces one side. 另一方面 introduces the other. 方便 means convenient; 贵 means expensive."];
 const questions=[phrase("你喜欢什么？","What do you like?"),phrase("你会做什么？","What do you know how to do?"),phrase("你今天能来吗？","Can you come today?"),phrase("哪个更好？","Which is better?"),phrase("你还喜欢什么？","What else do you like?"),phrase("有什么好处和坏处？","What are the advantages and disadvantages?")];
 const original=selected.curriculum!.cards[index];
 const wrong=phrase(tier===1?"我不喜欢。":tier===2?"我不会说中文。":tier===3?"我今天不能来。":tier===4?"两个都一样。":tier===5?"我只喜欢这个。":"只有好处。",["I don’t like it.","I don’t know how to speak Chinese.","I can’t come today.","Both are the same.","I only like this one.","There are only advantages."][tier-1]);
 const task=`For this practice, say: “${build.result.meaning}”`;
 const response=phrase("明白了，谢谢！","Got it, thank you!");
 const card={...original,id:`short-pattern-${tier}`,title:["Say what you like","Show a skill","Make a plan","Compare two options","Combine two facts","Explain both sides"][tier-1],explanation:explanations[tier-1],showExplanation:true,examples:[{...build.result,label:"Your useful sentence",keyWords:[]}],takeaway:explanations[tier-1],detail:undefined,checkAfterTeaching:false};
 return {...base,id:`short-v1-${tier}-${goal}`,outcome:card.title,situation:task,mission:task,skill:explanations[tier-1],targets:[build.result],match,build,transferBuild:build,completionLine:wins[tier-1],speakTargetId:build.result.id,
 chat:{mission:{context:"A quick exchange with Huahua.",task},huahua:tier===5?base.chat.huahua:questions[tier-1],choices:[wrong,build.result],expectedChoiceId:build.result.id,responses:{[build.result.id]:response},outcomeVisual:{[build.result.id]:"check"}},
 curriculum:{cards:[card],practices:[{kind:"build" as const,build}],blocks:[],vocabularyGroups:[{id:"core",title:"Words for your sentence",wordIds:match.map(w=>w.id)}],checksAfterTeaching:false,pronunciation:false,vocabularyMatching:true,note:{title:"Your new skill",text:wins[tier-1]}},
 template:{...base.template!,teaching:[],incomingTeaching:[],quizPairs:[]}};
}
