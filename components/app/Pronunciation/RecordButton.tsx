"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import {
  abortPcmRecording,
  startPcmRecording,
  stopPcmRecording,
  type PcmRecorderHandle,
} from "@/lib/audio/recordPcm";
import type { CharacterScore } from "@/lib/pronunciation/normalizeScore";
import type { IsolateTarget } from "@/lib/pronunciation/isolateTarget";
import { coerceIsolateTargets } from "@/lib/pronunciation/isolateTarget";
import {stopTextToSpeech} from "@/lib/utils/tts";
import { markFreshScore, prepareCelebrationSound, stopCelebrationSound } from "@/lib/pronunciation/celebration";

export type ScoreResult = {
  attemptId: string;
  /** Ephemeral: only a new scoring response may trigger a celebration. */
  newlyScored?: boolean;
  overallScore: number | null;
  characters: CharacterScore[];
  weakSyllables: IsolateTarget[];
};

export type RecordErrorKind = "mic" | "silent" | "rate_limit" | "network" | "generic";

export type RecordError = {
  kind: RecordErrorKind;
  message: string;
  /** Last captured blob when scoring failed after a successful record (retry scoring). */
  audioBlob?: Blob;
};

type UnitType = "word" | "sentence" | "syllable_drill";

const DEFAULT_MAX_SECONDS: Record<UnitType, number> = {
  word: 8,
  sentence: 15,
  syllable_drill: 8,
};
// A retry may remount the button after an error. Keep the same request identity
// for that captured Blob so the server can return the already-saved attempt.
const audioRequestIds = new WeakMap<Blob,string>();

function classifyError(message: string, status?: number): RecordErrorKind {
  if (status === 429 || /limit reached/i.test(message)) return "rate_limit";
  if (/microphone|permission|NotAllowed|getUserMedia/i.test(message)) return "mic";
  if (/silent|couldn't hear|no microphone audio/i.test(message)) return "silent";
  if (/fetch|network|Failed to fetch/i.test(message)) return "network";
  return "generic";
}

export default function RecordButton({
  sessionId,
  playbackOnly = false,
  scoreAudio,
  unitType,
  targetText,
  targetPinyin,
  islandWordId,
  itemId,
  courseActivityId,
  maxDuration,
  onBusyChange,
  onRecorded,
  onScored,
  onError,
  disabled = false,
  compact = false,
  /** When set, re-submit this blob instead of recording again (network retry). */
  retryBlob,
  onRetryConsumed,
}: {
  sessionId: string;
  playbackOnly?: boolean;
  scoreAudio?: (blob:Blob)=>Promise<ScoreResult>;
  compact?: boolean;
  unitType: UnitType;
  targetText: string;
  targetPinyin?: string;
  islandWordId?: string;
  itemId?: string;
  courseActivityId?: string;
  maxDuration?: number;
  onBusyChange?: (busy:boolean)=>void;
  onRecorded?: (blob: Blob) => void;
  onScored: (result: ScoreResult) => void;
  onError?: (error: RecordError) => void;
  disabled?: boolean;
  retryBlob?: Blob | null;
  onRetryConsumed?: () => void;
}) {
  const alive=useRef(true),starting=useRef(false),captureVersion=useRef(0);
  const [startingMic,setStartingMic]=useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [scoring, setScoring] = useState(false);
  const recorder = useRef<PcmRecorderHandle | null>(null);
  const lastBlob = useRef<Blob | null>(null);
  const requestIds = useRef(audioRequestIds);
  const maxSeconds = maxDuration ?? DEFAULT_MAX_SECONDS[unitType];
  useEffect(()=>{onBusyChange?.(recording||scoring||startingMic);},[recording,scoring,startingMic,onBusyChange]);
  useEffect(()=>()=>onBusyChange?.(false),[onBusyChange]);

  useEffect(() => {
    if (!recording) return;
    const interval = window.setInterval(() => setSeconds((v) => v + 1), 1000);
    return () => window.clearInterval(interval);
  }, [recording]);

  useEffect(() => {
    if (recording && seconds >= maxSeconds) void stopAndSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, seconds, maxSeconds]);

  useEffect(() => {alive.current=true;return () => {alive.current=false;captureVersion.current++;if(recorder.current)abortPcmRecording(recorder.current);};}, []);

  useEffect(() => {
    if (retryBlob) {
      void submitBlob(retryBlob).finally(() => onRetryConsumed?.());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryBlob]);

  const submitBlob = async (blob: Blob) => {
    lastBlob.current = blob;
    onRecorded?.(blob);
    if (playbackOnly) return;
    setScoring(true);
    try {
      if(scoreAudio){const result=await scoreAudio(blob);if(alive.current)onScored(markFreshScore(result));return;}
      const form = new FormData();
      form.append("sessionId", sessionId);
      form.append("unitType", unitType);
      if(itemId)form.append("itemId",itemId);
      if(courseActivityId)form.append("courseActivityId",courseActivityId);
      form.append("targetText", targetText);
      if (targetPinyin) form.append("targetPinyin", targetPinyin);
      if (islandWordId) form.append("islandWordId", islandWordId);
      const requestId = requestIds.current.get(blob) ?? crypto.randomUUID();
      requestIds.current.set(blob, requestId);
      form.append("clientRequestId", requestId);
      form.append("audio", blob, "recording.wav");

      const response = await fetch(courseActivityId?"/api/pronunciation/course/score":"/api/pronunciation/score", { method: "POST", body: form });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        const message =
          typeof data?.error === "string" ? data.error : "Unable to score recording.";
        throw Object.assign(new Error(message), { status: response.status });
      }
      onScored(markFreshScore({
        attemptId: data.attemptId,
        overallScore: data.overallScore ?? null,
        characters: data.score?.characters ?? [],
        weakSyllables: coerceIsolateTargets(data.weakSyllables),
      }));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to score recording.";
      const status = cause && typeof cause === "object" && "status" in cause ? Number((cause as { status: number }).status) : undefined;
      if(alive.current)onError?.({
        kind: classifyError(message, status),
        message,
        audioBlob: lastBlob.current ?? undefined,
      });
    } finally {
      if(alive.current)setScoring(false);
    }
  };

  const start = async () => {
    if (disabled || recording || scoring || starting.current) return;
    starting.current=true;setStartingMic(true);const version=++captureVersion.current;
    stopTextToSpeech();
    stopCelebrationSound();
    prepareCelebrationSound();
    setSeconds(0);
    try {
      const pending=startPcmRecording();
      void pending.then(handle=>{if(!alive.current||version!==captureVersion.current)abortPcmRecording(handle);},()=>{});
      let timer:ReturnType<typeof setTimeout>|undefined;
      try {
       const handle=await Promise.race([pending,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("Microphone request timed out")),12000);})]);
       if(!alive.current||version!==captureVersion.current)return;
       recorder.current=handle;setRecording(true);
      } finally {if(timer)clearTimeout(timer);}
    } catch {
      if(alive.current)onError?.({
        kind: "mic",
        message: "We need microphone access to hear your pronunciation. Allow access and try again.",
      });
    } finally {captureVersion.current++;starting.current=false;if(alive.current)setStartingMic(false);}
  };

  const stopAndSubmit = async () => {
    if (!recorder.current) return;
    setRecording(false);
    let blob: Blob;
    try {
      blob = stopPcmRecording(recorder.current);
    } catch (cause) {
      recorder.current = null;
      const message = cause instanceof Error ? cause.message : "Unable to prepare the recording.";
      onError?.({ kind: classifyError(message), message });
      return;
    }
    recorder.current = null;
    await submitBlob(blob);
  };

  if(startingMic)return <p role="status" className="py-4 text-center text-sm">Starting microphone… Allow access when your browser asks.</p>;

  if (scoring) {
    return (
      <div className={`flex items-center justify-center gap-3 ${compact?"":"flex-col"}`}>
        <div
          className={`relative flex shrink-0 items-center justify-center rounded-full text-white ${compact?"h-12 w-12":"h-20 w-20"}`}
          style={{ background: "var(--lingo-accent-gradient)" }}
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-sky-300/40" />
          <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-white" />
        </div>
        <p className="text-sm font-semibold text-[var(--lingo-text-muted)]">Checking your pronunciation…</p>
      </div>
    );
  }

  if (recording) {
    return (
      <div className={`flex items-center justify-center gap-3 ${compact?"":"flex-col"}`}>
        <button
          type="button"
          onClick={() => void stopAndSubmit()}
          className={`relative flex shrink-0 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition hover:bg-red-600 ${compact?"h-12 w-12":"h-20 w-20"}`}
          aria-label="Stop recording"
        >
          <span className="absolute inset-[-6px] animate-ping rounded-full bg-red-400/30" />
          <Square size={26} fill="currentColor" />
        </button>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-red-600">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          Listening… {seconds}s / {maxSeconds}s
        </p>
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center gap-3 ${compact?"":"flex-col"}`}>
      <button
        type="button"
        onClick={() => void start()}
        disabled={disabled}
        className={`flex shrink-0 items-center justify-center rounded-full text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-50 ${compact?"h-12 w-12":"h-20 w-20"}`}
        style={{ background: "var(--lingo-accent-gradient)", boxShadow: "0 12px 28px rgba(33,118,174,.28)" }}
        aria-label="Tap to record"
      >
        <Mic size={28} />
      </button>
      <p className="text-sm font-bold text-[var(--lingo-navy)]">Tap to record</p>
    </div>
  );
}
