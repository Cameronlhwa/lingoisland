import { soundEffectsEnabled } from "./soundPreferences";
export type InteractionSound = "tap" | "pickup" | "drop" | "match" | "retry";
let context: AudioContext | null = null;
let version = 0, lastPlayed = -Infinity;
let speechActive = false;
const voices = new Set<OscillatorNode>();
export function stopInteractionSounds() {
  version++;
  for (const voice of Array.from(voices)) { try { voice.stop(); } catch {} }
  voices.clear();
}
export function setInteractionSpeechActive(active: boolean) {
  speechActive = active;
  if (active) stopInteractionSounds();
}
export function interactionSoundsBlocked() {
  if (typeof document === "undefined" || document.hidden || !soundEffectsEnabled() || speechActive) return true;
  if (window.speechSynthesis?.speaking || document.querySelector('button[aria-label="Stop recording"], [data-audio-recording="true"]')) return true;
  return Array.from(document.querySelectorAll<HTMLMediaElement>("audio, video")).some(media => !media.paused && !media.ended);
}
/** Unlock at pointer/key down, before a drag moves outside browser user activation. */
export function prepareInteractionSounds(): AudioContext | null {
  if (typeof window === "undefined" || document.hidden || !soundEffectsEnabled()) return null;
  try {
    const AudioContextClass = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!context || context.state === "closed") context = new AudioContextClass();
    if (context.state !== "running") void context.resume().catch(() => {});
    return context;
  } catch { return null; }
}

/** Short, quiet synthesized cues. No downloads, delayed queue, or background playback. */
export function playInteractionSound(kind: InteractionSound) {
  if (interactionSoundsBlocked()) return;
  const now = performance.now();
  if (now - lastPlayed < 65) return;
  lastPlayed = now;
  try {
    const current = prepareInteractionSounds();
    if (!current) return;
    const token = ++version;
    const play = () => {
      if (token !== version || interactionSoundsBlocked() || current.state !== "running") return;
      stopInteractionSounds();
      const notes: Record<InteractionSound, Array<[number, number, number]>> = {
        tap: [[620, 0, .065]], pickup: [[440, 0, .075]], drop: [[360, 0, .085]],
        match: [[660, 0, .09], [880, .065, .11]], retry: [[240, 0, .085]],
      };
      for (const [frequency, delay, duration] of notes[kind]) {
        const oscillator = current.createOscillator(), gain = current.createGain();
        const start = current.currentTime + delay;
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * (kind === "pickup" ? 1.25 : .8), start + duration);
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(kind === "tap" ? .08 : .11, start + .006);
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
        oscillator.connect(gain); gain.connect(current.destination);
        voices.add(oscillator);
        oscillator.onended = () => { voices.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(start); oscillator.stop(start + duration + .01);
      }
    };
    if (current.state !== "running") void current.resume().then(() => { if (performance.now() - now < 200) play(); }).catch(() => {});
    else play();
  } catch { /* Sound feedback must never block an action. */ }
}
