import { playOnboardingTextToSpeech } from "@/lib/utils/tts";

export function say(text: string, onUnavailable?: () => void) {
  void playOnboardingTextToSpeech(text, 0.8).catch(() => onUnavailable?.());
}
