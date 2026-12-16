import {playTextToSpeech} from "@/lib/utils/tts";
/** Authored and generated journey content uses the regular speech service, never guest placement audio. */
export function playJourneyAudio(text:string,onEnded?:()=>void) {
  return playTextToSpeech(text,0.8,onEnded,"/api/tts",{signal:AbortSignal.timeout(15000)});
}
