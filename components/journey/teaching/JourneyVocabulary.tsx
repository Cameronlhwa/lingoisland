"use client";
import JourneyMatchWords from "./JourneyMatchWords";
import type { JourneyWord } from "@/lib/journey/teaching/types";
import type { LessonProgress } from "@/lib/journey/teaching/curriculum";
import { journeyVocabulary } from "@/lib/journey/teaching/vocabulary";
import { JourneyButton, JourneyTextButton, JourneyPhraseCard } from "./JourneyLessonUI";
import styles from "./JourneyActivities.module.css";

export default function JourneyVocabulary({words,groups,progress,saving,onSave,onComplete}: {
  words:JourneyWord[];groups:Array<{wordIds:string[]}>;progress:LessonProgress;saving:boolean;
  onSave:(patch:Partial<LessonProgress>)=>void;onComplete:(patch?:Partial<LessonProgress>)=>void;
}) {
  const known=progress.vocabularyKnownIds??[];
  // Old checkpoints counted the grammar card as a word; preserve their place.
  const legacy=journeyVocabulary(words,groups,known,progress.vocabularyIndex??0);
  const vocabulary=words.filter(word=>word.id!=="grammar-core");
  const legacyIndex=legacy.unknown.slice(0,legacy.index).filter(word=>word.id!=="grammar-core").length;
  const view=journeyVocabulary(vocabulary,groups,known,progress.vocabularyFlow==="inline"?progress.vocabularyIndex??0:legacyIndex);
  const patch=(value:Partial<LessonProgress>):Partial<LessonProgress>=>({vocabularyChecked:true,vocabularyFlow:"inline",...value});
  const save=(value:Partial<LessonProgress>)=>onSave(patch(value));
  if(!view.unknown.length)return <section data-testid="lesson-vocabulary" data-vocabulary-step="known"><p>You know these words. Let’s use them in this lesson.</p><JourneyButton disabled={saving} onClick={()=>onComplete(patch({}))}>Continue to grammar</JourneyButton></section>;
  const word=view.unknown[view.index],lastInBatch=view.index===view.batchStart+view.batch.length-1;
  const finishBatch=()=>{
    const index=view.batchStart+view.batch.length;
    if(index>=view.unknown.length)onComplete(patch({}));else save({vocabularyIndex:index,vocabularyTesting:false});
  };
  return <section data-testid="lesson-vocabulary" data-vocabulary-step={progress.vocabularyTesting?"test":"teach"} data-vocabulary-index={view.index} data-batch-ids={view.batch.map(word=>word.id).join("|")}>
    <p className={styles.eyebrow}>Vocabulary · Group {Math.floor(view.batchStart/3)+1} of {Math.ceil(view.unknown.length/3)}</p>
    {progress.vocabularyTesting?<JourneyMatchWords key={view.batchStart} words={view.quiz} onComplete={finishBatch}/>:<>
      <JourneyPhraseCard key={word.id} phrase={{...word,meaning:word.label}}/>
      <JourneyButton disabled={saving} data-testid="lesson-teach-continue" onClick={()=>save(lastInBatch?{vocabularyTesting:true}:{vocabularyIndex:view.index+1,vocabularyTesting:false})}>{lastInBatch?"Practise these words":"Next word"}</JourneyButton>
      <JourneyTextButton disabled={saving} data-testid="vocabulary-skip-word" onClick={()=>{
        const vocabularyKnownIds=Array.from(new Set([...known,word.id]));
        const remaining=view.unknown.length-1;
        if(remaining<=view.batchStart){onComplete(patch({vocabularyKnownIds}));return;}
        save({vocabularyKnownIds,vocabularyIndex:Math.min(view.index,remaining-1),vocabularyTesting:view.index>=remaining});
      }}>Already know this</JourneyTextButton>
    </>}
  </section>;
}
