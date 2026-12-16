"use client";
import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { soundEffectsEnabled, setSoundEffectsEnabled, SOUND_EFFECTS_CHANGED } from "@/lib/audio/soundPreferences";
import { playInteractionSound, prepareInteractionSounds } from "@/lib/audio/interactionSounds";
import { stopCelebrationSound } from "@/lib/pronunciation/celebration";
export default function SoundEffectsButton() {
  const [enabled,setEnabled]=useState(true);
  useEffect(()=>{const sync=()=>setEnabled(soundEffectsEnabled());sync();window.addEventListener(SOUND_EFFECTS_CHANGED,sync);window.addEventListener("storage",sync);return()=>{window.removeEventListener(SOUND_EFFECTS_CHANGED,sync);window.removeEventListener("storage",sync);};},[]);
  return <button type="button" data-ui-sound="off" aria-label={enabled?"Mute sound effects":"Turn on sound effects"} aria-pressed={enabled} title={enabled?"Sound effects on":"Sound effects off"} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e2e6dc] bg-white text-[#246b54]" onClick={()=>{
    const next=!enabled;setSoundEffectsEnabled(next);setEnabled(next);
    if(next){prepareInteractionSounds();playInteractionSound("match");}else stopCelebrationSound();
  }}>{enabled?<Volume2 size={18} aria-hidden/>:<VolumeX size={18} aria-hidden/>}</button>;
}
