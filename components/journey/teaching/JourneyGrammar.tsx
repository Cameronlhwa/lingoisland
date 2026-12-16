"use client";
import {useState} from "react";
import type {JourneyGrammarStep} from "@/lib/journey/teaching/grammarSequence";
import type {JourneyPractice,JourneyReading} from "@/lib/journey/teaching/types";
import JourneyBuildSentence from "./JourneyBuildSentence";
import JourneyWriting from "./JourneyWriting";
import {JourneyAudio,JourneyButton,JourneyFeedback,JourneyPhraseCard,JourneyTextButton} from "./JourneyLessonUI";
import styles from "./JourneyActivities.module.css";
function Reading({reading}: {reading:JourneyReading}) {
 const [support,setSupport]=useState(false);
 return <section><h3 className={styles.title}>{reading.title}</h3><p className={styles.reading} lang="zh-CN">{reading.text}</p><JourneyAudio text={reading.text}/><JourneyTextButton aria-expanded={support} onClick={()=>setSupport(current=>!current)}>{support?"Hide reading support":"Show reading support"}</JourneyTextButton>{support&&<><p className={styles.pinyin}>{reading.pinyin}</p><p className={styles.description}>{reading.translation}</p></>}</section>;
}
function Choice({practice,onEvidence,onComplete}: {practice:Extract<JourneyPractice,{kind:"choice"}>;onEvidence:(value:string)=>void;onComplete:()=>void}) {
 const [selected,setSelected]=useState<string|null>(null),[result,setResult]=useState<boolean|null>(null);
 return <><h2 className={styles.title}>{practice.prompt}</h2><div className={styles.grid}>{practice.choices.map(choice=><button type="button" key={choice.id} className={styles.word} data-testid={`grammar-option-${choice.id}`} aria-pressed={selected===choice.id} disabled={result===true} onClick={()=>{setSelected(choice.id);setResult(null);}}><strong lang="zh-CN">{choice.hanzi}</strong><span>{choice.pinyin}</span></button>)}</div>
 {result!==null&&<JourneyFeedback correct={result}>{result?practice.explanation:"Check the meaning and try again."}</JourneyFeedback>}
 <JourneyButton data-testid="grammar-check" disabled={!selected} onClick={()=>{if(result){onComplete();return;}const correct=!practice.correct||selected===practice.correct;setResult(correct);if(correct&&selected)onEvidence(selected);}}>{result?"Continue":"Check answer"}</JourneyButton></>;
}
export default function JourneyGrammar({islandId,step,index,total,responses,onResponse,onEvidence,onComplete}: {
 islandId:string;step:JourneyGrammarStep;index:number;total:number;responses:Record<string,string>;
 onResponse:(id:string,text:string)=>void;onEvidence:(answer:unknown)=>void;onComplete:()=>void;
}) {
 if(step.kind==="teach")return <section data-testid="grammar-practice" data-grammar-step={step.id} data-grammar-kind={step.kind} data-grammar-index={index}><div data-testid="grammar-teaching" data-teaching-format={step.card.format}>
   <p className={styles.eyebrow}>Learn · {index+1} of {total}</p><h2 className={styles.title}>{step.card.title}</h2><p className={styles.description}>{step.card.explanation}</p>
   <div className={styles.examples}>{step.card.examples.map(example=><section className={styles.example} key={example.id}><h3>{example.label}</h3><p className={styles.hanzi} lang="zh-CN">{example.hanzi}</p><p className={styles.pinyin}>{example.pinyin}</p><p className={styles.meaning}>{example.meaning}</p><JourneyAudio text={example.hanzi}/></section>)}</div>
   <p className={styles.hint}>{step.card.takeaway}</p><JourneyButton data-testid="grammar-continue" onClick={onComplete}>Try it in a sentence</JourneyButton>
 </div></section>;
 const practice=step.practice;
 return <section data-testid="grammar-practice" data-grammar-step={step.id} data-grammar-kind={step.kind} data-grammar-index={index}>
   <p className={styles.eyebrow}>Practice · {index+1} of {total}</p>
   {"reading" in practice&&practice.reading&&<Reading reading={practice.reading}/>}
   {practice.kind==="build"?<JourneyBuildSentence prompt={practice.build} onEvidence={onEvidence} onComplete={onComplete}/>
    :practice.kind==="writing"?<JourneyWriting islandId={islandId} stepId={step.id} practice={practice} value={responses[step.id]??""} onChange={text=>onResponse(step.id,text)} onComplete={onComplete}/>
    :practice.kind==="choice"?<Choice practice={practice} onEvidence={onEvidence} onComplete={onComplete}/>
    :practice.kind==="reading"?<JourneyButton onClick={onComplete}>Continue</JourneyButton>
    :<><h2 className={styles.title}>Words for this conversation</h2>{practice.words.map(word=><JourneyPhraseCard key={word.id} phrase={word}/>)}<JourneyButton onClick={onComplete}>Continue</JourneyButton></>}
 </section>;
}
