import { playTextToSpeech } from "@/lib/utils/tts";

/** Account-free audio restricted by the server to authored onboarding content. */
export function playOnboardingTextToSpeech(text: string, rate = 1, onEnded?: () => void, onPlaying?: (audio: HTMLAudioElement) => void) {
  return playTextToSpeech(text, rate, onEnded, "/api/onboarding/tts", {onPlaying});
}
