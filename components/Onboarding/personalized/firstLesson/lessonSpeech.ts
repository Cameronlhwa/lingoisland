import { createContext, useContext } from "react";
import { playOnboardingTextToSpeech } from "@/lib/onboarding/personalized/audio";
import { playTextToSpeech } from "@/lib/utils/tts";

// Guest speech stays restricted even when a request fails.
export const JourneyAudio = createContext(false);
export function say(text: string, onUnavailable?: () => void, rate = 0.8) {
  void playOnboardingTextToSpeech(text, rate).catch(() => onUnavailable?.());
}
export function sayJourney(
  text: string,
  onUnavailable?: () => void,
  rate = 0.8,
) {
  void playTextToSpeech(text, rate).catch(() => onUnavailable?.());
}
export function useLessonSpeech() {
  return useContext(JourneyAudio) ? sayJourney : say;
}
