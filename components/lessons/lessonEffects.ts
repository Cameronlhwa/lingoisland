"use client";
import { createContext, useContext } from "react";

export type Cue =
  "fairyDust" | "drop" | "match" | "win" | "tap" | "water" | "stamp" | "turn" | "letterSpin" | "letterBurst";
export const effectsPreference = "island:onboarding-effects-muted";
export const LessonEffects = createContext<null | ((cue: Cue) => void)>(null);
export const usePassage = () => useContext(LessonEffects);

// Short, locally synthesized Foley. Audio is unlocked only by a gesture.
export function effect(ctx: AudioContext, cue: Exclude<Cue, "fairyDust">) {
  const length = {
    drop: 0.062,
    match: 0.112,
    win: 0.205,
    tap: 0.085,
    water: 0.33,
    stamp: 0.16,
    turn: 0.19,
    letterSpin: 0.84,
    letterBurst: 0.56,
  }[cue];
  const buffer = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * length),
    ctx.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  let low = 0,
    phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    low += 0.16 * (Math.random() * 2 - 1 - low);
    if (cue === "letterSpin") {
      // Two passes of the paper edge, with a quick intake before the burst.
      const rush = Math.sin(Math.PI * t) ** 2;
      const flutter = Math.sin(2 * Math.PI * t) ** 4;
      samples[i] = low * (0.11 * rush + 0.16 * flutter);
      continue;
    }
    if (cue === "letterBurst") {
      // A short pressure pop under a soft spray of paper noise.
      phase += (2 * Math.PI * (80 + 220 * Math.exp(-24 * t))) / ctx.sampleRate;
      samples[i] =
        Math.min(1, t * 200) *
        (0.2 * Math.sin(phase) * Math.exp(-16 * t) +
          0.32 * low * Math.exp(-5 * t)) *
        (1 - t);
      continue;
    }
    if (cue === "drop" || cue === "match" || cue === "win") {
      // A damped wooden landing, a bubble for a pair and a brief spray for a full answer.
      const win = cue === "win";
      const hz = cue === "drop" ? 235 - 120 * t : 460 + 780 * Math.sqrt(t);
      phase += (Math.PI * 2 * hz) / ctx.sampleRate;
      samples[i] =
        Math.min(1, t * 35) *
          Math.exp(-6 * t) *
          (0.094 * Math.sin(phase) + 0.09 * low) +
        (win ? 0.14 * low * Math.sin(t * Math.PI) ** 2 : 0);
      continue;
    }
    phase +=
      (Math.PI * 2 * (cue === "tap" ? 440 + 650 * t : 185 - 95 * t)) /
      ctx.sampleRate;
    const impact = Math.sin(phase) * Math.exp(-7 * t);
    samples[i] =
      Math.min(1, t * 30) *
      (cue === "tap"
        ? 0.095 * impact
        : cue === "stamp"
          ? 0.18 * impact + 0.21 * low * Math.exp(-9 * t)
          : low *
            (cue === "water" ? 0.17 : 0.095) *
            Math.sin(Math.PI * t) ** 2);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}
