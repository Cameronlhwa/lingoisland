export const SOUND_EFFECTS_CHANGED = "lingo:sound-effects-changed";
// Keep the existing preference so learners who already muted celebrations stay muted.
const KEY = "lingo-celebration-sound";
export function soundEffectsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(KEY) !== "off"; } catch { return true; }
}
export function setSoundEffectsEnabled(enabled: boolean): void {
  try { window.localStorage.setItem(KEY, enabled ? "on" : "off"); } catch {}
  if (typeof window !== "undefined") window.dispatchEvent?.(new Event(SOUND_EFFECTS_CHANGED));
}
