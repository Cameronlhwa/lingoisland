import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {resolve,dirname,relative} from "node:path";
import {journeyVocabulary} from "../../lib/journey/teaching/vocabulary";
import {grammarSteps} from "../../lib/journey/teaching/grammarSequence";
import {gradeJourneyWriting} from "../../lib/journey/teaching/writingGrader";
import {updateLessonProgress,compileJourneyLesson,selectObjective} from "../../lib/journey/teaching/curriculum";
import {lesson,point,words} from "./fixtures";

test("journey lesson import graph never reaches onboarding modules or endpoints",()=>{
 const root=process.cwd(),visited=new Set<string>(),violations:string[]=[];
 const visit=(path:string)=>{
  if(visited.has(path))return;visited.add(path);
  const text=readFileSync(path,"utf8");
  if(text.includes('"/api/onboarding/')||text.includes("'/api/onboarding/"))violations.push(relative(root,path)+": guest endpoint");
  for(const match of Array.from(text.matchAll(/(?:from\s*|import\s*\()(["'])([^"']+)\1/g))){
   const spec=match[2];if(!spec.startsWith("@/")&&!spec.startsWith("."))continue;
   if(/onboarding/i.test(spec)){violations.push(relative(root,path)+" → "+spec);continue;}
   const base=spec.startsWith("@/")?resolve(root,spec.slice(2)):resolve(dirname(path),spec);
   const file=[base+".ts",base+".tsx",resolve(base,"index.ts"),resolve(base,"index.tsx")].find(existsSync);
   if(file)visit(file);
  }
 };
 for(const path of ["components/journey/teaching/JourneyLessonPlayer.tsx","app/app/topic-islands/[id]/learn/page.tsx","app/app/topic-islands/[id]/learn/preparing/page.tsx",...(["lesson","lesson-writing","lesson-progress","lesson-speaking"].map(name=>`app/api/topic-islands/[id]/${name}/route.ts`))])visit(resolve(root,path));
 assert.deepEqual(violations,[]);
 assert.ok(visited.size>20,"Audit must follow transitive imports, not just the player");
});
test("journey schema preserves persisted grammar checkpoints and content",()=>{
 assert.deepEqual(grammarSteps(lesson.curriculum).map(step=>step.id),[`${lesson.objective.id}:teach`,`${lesson.objective.id}:check`,"practice:0"]);
 const advanced=compileJourneyLesson("advanced","Coffee",selectObjective("B2",1),point,words);
 assert.equal(grammarSteps(advanced.curriculum).at(-1)?.id,"practice:1");
 assert.equal(updateLessonProgress(advanced,{stepId:"speaking"},{stepId:"chat",speakingPath:"reading"}).speakingPath,"reading");
});
test("journey vocabulary resumes its own ordered three-word batches and reviews only taught words",()=>{
 const list=Array.from({length:7},(_,i)=>({id:String(i),hanzi:`词${i}`,pinyin:"cí",label:`word ${i}`}));
 const initial=journeyVocabulary(list,[],[],0);
 assert.deepEqual(initial.batch.map(word=>word.id),["0","1","2"]);
 const resumed=journeyVocabulary(list,[],["0"],4);
 assert.deepEqual(resumed.batch.map(word=>word.id),["4","5","6"]);
 const tail=journeyVocabulary(list,[],[],6);
 assert.deepEqual(tail.quiz.map(word=>word.id),["6","5","4"]);
 assert.equal(journeyVocabulary(list,[],list.map(word=>word.id)).unknown.length,0);
});
test("journey writing grading uses its lesson context and rejects malformed provider output",async()=>{
 const content=compileJourneyLesson("island","Work",selectObjective("B2",1),point,words);
 const task=content.curriculum.practices.find(practice=>practice.kind==="writing");assert.ok(task?.kind==="writing");
 let sent:any;
 const fetcher=(async(_url,options)=>{sent=JSON.parse(String(options?.body));return Response.json({choices:[{message:{content:JSON.stringify({correct:true,feedback:"Natural use of the pattern."})}}]});}) as typeof fetch;
 const grade=await gradeJourneyWriting(task,"除了工作以外，我还喜欢读书。",{apiKey:"test",topic:"Work",objective:"Add a point",fetcher});
 assert.equal(grade.status,"correct");assert.match(sent.messages[0].content,/journey lesson/);
 assert.equal(JSON.parse(sent.messages[1].content).objective,"Add a point");
 assert.equal((await gradeJourneyWriting(task,"答案",{apiKey:null})).status,"unavailable");
 assert.equal((await gradeJourneyWriting(task,"答案",{apiKey:"test",fetcher:(async()=>Response.json({choices:[{message:{content:'{"correct":"yes"}'}}]})) as typeof fetch})).status,"unavailable");
});
