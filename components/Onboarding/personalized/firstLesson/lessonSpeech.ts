import { playTextToSpeech } from "@/lib/utils/tts";

export function say(text: string, onUnavailable?: () => void) {
  void playTextToSpeech(text, 0.8).catch(() => onUnavailable?.());
}
