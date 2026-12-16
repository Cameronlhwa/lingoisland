"use client";
import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { Volume2, Loader2 } from "lucide-react";
import { celebrateJourneySuccess } from "@/lib/journey/teaching/celebration";
import { playJourneyAudio } from "@/lib/journey/teaching/audio";
import ButtonContent from "@/components/ui/ButtonContent";
import type { JourneyPhrase } from "@/lib/journey/teaching/types";
import styles from "./JourneyActivities.module.css";

export function JourneyButton({children,className = "",...props}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`${styles.primary} ${className}`}><ButtonContent>{children}</ButtonContent></button>;
}
export function JourneyTextButton({children,className = "",...props}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`${styles.textButton} ${className}`}><ButtonContent>{children}</ButtonContent></button>;
}
/** A failed playback belongs to this control, never to the entire lesson or the next activity. */
export function JourneyAudio({text,label = "Listen",ariaLabel}: {text:string;label?:string;ariaLabel?:string}) {
  const [loading,setLoading]=useState(false),[error,setError]=useState(false);
  const alive=useRef(true),request=useRef(0),inFlight=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;request.current++;};},[]);
  useEffect(()=>{request.current++;inFlight.current=false;setLoading(false);setError(false);},[text]);
  const play=async()=>{
    if(inFlight.current)return;
    inFlight.current=true;const id=++request.current;setLoading(true);setError(false);
    try{await playJourneyAudio(text);}
    catch{if(alive.current&&request.current===id)setError(true);}
    finally{if(alive.current&&request.current===id){inFlight.current=false;setLoading(false);}}
  };
  return <div className={styles.audioControl}>
    <button type="button" className={styles.audio} disabled={loading} aria-label={ariaLabel??`${label}: ${text}`} onClick={()=>void play()}>
      {loading?<Loader2 size={16} className={styles.spinner} aria-hidden/>:<Volume2 size={16} aria-hidden/>}<span>{loading?"Preparing audio…":error?"Retry audio":label}</span>
    </button>
    {error&&<p role="status" className={styles.audioError}>This audio couldn’t play. Try again.</p>}
  </div>;
}
export function JourneyPhraseCard({phrase}: {phrase:JourneyPhrase}) {
  return <section className={styles.phraseCard}>
    <p className={styles.hanzi} lang="zh-CN">{phrase.hanzi}</p><p className={styles.pinyin}>{phrase.pinyin}</p>
    <p className={styles.meaning}>{phrase.meaning}</p><JourneyAudio text={phrase.hanzi}/>
  </section>;
}
export function JourneyFeedback({correct,children}: {correct:boolean;children:ReactNode}) {
  const celebrated = useRef(false);
  useEffect(() => {
    if (correct && !celebrated.current) celebrateJourneySuccess();
    celebrated.current = correct;
  }, [correct]);
  return <p role="status" className={styles.feedback} data-correct={correct}>{children}</p>;
}
