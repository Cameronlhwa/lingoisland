"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, LoaderCircle, Pause, Play } from "lucide-react";
import type {
  LessonPhrase,
  ChatTurn,
} from "@/lib/onboarding/personalized/firstLesson/types";
import { playOnboardingTextToSpeech } from "@/lib/onboarding/personalized/audio";
import { stopTextToSpeech } from "@/lib/utils/tts";
import s from "./LessonChat.module.css";

export function useChatVoice(onUnavailable: () => void) {
  const [active, setActive] = useState("");
  const [loading, setLoading] = useState(false);
  const [paused, setPaused] = useState(false);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const audio = useRef<HTMLAudioElement | null>(null);
  const version = useRef(0);
  function stop() {
    version.current++;
    audio.current = null;
    stopTextToSpeech();
    setActive("");
    setLoading(false);
    setPaused(false);
  }
  useEffect(
    () => () => {
      version.current++;
    },
    [],
  );
  function play(id: string, phrase: LessonPhrase) {
    if (active === id && audio.current) {
      const player = audio.current;
      if (!player.paused) {
        player.pause();
        setPaused(true);
        return;
      }
      setPaused(false);
      const token = version.current;
      void player.play().catch(() => {
        if (token === version.current) {
          stop();
          onUnavailable();
        }
      });
      return;
    }
    stop();
    const token = version.current;
    setActive(id);
    setLoading(true);
    const failed = () => {
      if (version.current === token) {
        stop();
        onUnavailable();
      }
    };
    void playOnboardingTextToSpeech(
      phrase.hanzi,
      0.8,
      () => {
        if (version.current === token) {
          audio.current = null;
          setActive("");
          setLoading(false);
          setPaused(false);
        }
      },
      (player) => {
        if (token !== version.current) return;
        audio.current = player;
        setLoading(false);
        if (Number.isFinite(player.duration))
          setDurations((old) => ({
            ...old,
            [phrase.hanzi]: Math.ceil(player.duration),
          }));
        player.addEventListener("error", failed, { once: true });
      },
    ).catch(failed);
  }
  return { active, loading, paused, durations, play, stop };
}
type Voice = ReturnType<typeof useChatVoice>;
function Avatar() {
  return <span aria-hidden className={s.avatar} />;
}

export function ChatIdentity({ count }: { count?: number }) {
  return (
    <div className={s.identity}>
      <Avatar />
      <div>
        <strong>Huahua</strong>
        {count ? (
          <small data-testid="chat-message-count">Message {count} of 2</small>
        ) : (
          <small>Mandarin practice</small>
        )}
      </div>
    </div>
  );
}

type LanguageHints = { english: boolean; pinyin: boolean };

export function TranslationToggles({
  english,
  pinyin,
  toggleEnglish,
  togglePinyin,
}: LanguageHints & {
  toggleEnglish: () => void;
  togglePinyin: () => void;
}) {
  return (
    <div className={s.toggles} role="group" aria-label="Chat language hints">
      <button
        type="button"
        role="switch"
        aria-checked={english}
        onClick={toggleEnglish}
      >
        Show English
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={pinyin}
        onClick={togglePinyin}
      >
        Show pinyin
      </button>
    </div>
  );
}

function VoiceNote({
  phrase,
  id,
  voice,
  disabled,
}: {
  phrase: LessonPhrase;
  id: string;
  voice: Voice;
  disabled: boolean;
}) {
  const current = voice.active === id;
  const playing = current && !voice.paused;
  const loading = current && voice.loading;
  const duration = voice.durations[phrase.hanzi];
  const label = loading
    ? "Loading"
    : playing
      ? "Pause"
      : current
        ? "Resume"
        : id === "question"
          ? "Replay question"
          : "Replay message";
  return (
    <button
      type="button"
      className={s.voice}
      disabled={disabled || loading}
      aria-label={label + ": " + phrase.hanzi}
      onClick={() => voice.play(id, phrase)}
    >
      <span className={s.play}>
        {loading ? (
          <LoaderCircle className="motion-safe:animate-spin" size={16} />
        ) : playing ? (
          <Pause size={14} fill="currentColor" />
        ) : (
          <Play size={14} fill="currentColor" />
        )}
      </span>
      <span className={s.wave} data-playing={playing && !loading} aria-hidden>
        {Array.from({ length: 29 }, (_, n) => (
          <i
            key={n}
            style={{
              height:
                4 +
                Math.round(
                  19 *
                    Math.abs(
                      Math.sin(n * 8 + phrase.hanzi.length) *
                        Math.cos(n * 0.37),
                    ),
                ),
              animationDelay: n * 0.04 + "s",
            }}
          />
        ))}
      </span>
      {duration != null && (
        <small>
          {Math.floor(duration / 60)}:{String(duration % 60).padStart(2, "0")}
        </small>
      )}
    </button>
  );
}

export function ChatMessages({
  previous,
  turn,
  question,
  replyId,
  typing,
  voice,
  disabled,
  english,
  pinyin,
}: LanguageHints & {
  previous?: { turn: ChatTurn; replyId: string };
  turn: ChatTurn;
  question: boolean;
  replyId?: string | null;
  typing: boolean;
  voice: Voice;
  disabled: boolean;
}) {
  const [exceptions, setExceptions] = useState<string[]>([]);
  useEffect(() => {
    setExceptions([]);
  }, [english, pinyin]);
  function message(id: string, phrase?: LessonPhrase, mine = false) {
    if (!phrase?.hanzi) return null;
    const override = exceptions.includes(id);
    const showEnglish = override ? !(english && pinyin) : english;
    const showPinyin = override ? !(english && pinyin) : pinyin;
    const expanded = showEnglish && showPinyin;
    return (
      <div
        className={s.row}
        data-mine={mine}
        data-testid={
          id === "question"
            ? "chat-question"
            : id === "previousReply"
              ? "chat-first-message"
              : undefined
        }
        key={id}
      >
        {!mine && <Avatar />}
        <div className={s.bubble}>
          {!mine && (
            <VoiceNote
              id={id}
              phrase={phrase}
              voice={voice}
              disabled={disabled}
            />
          )}
          <button
            type="button"
            className={s.transcript}
            aria-expanded={expanded}
            title="Pinyin and English"
            onClick={() =>
              setExceptions((old) =>
                old.includes(id) ? old.filter((x) => x !== id) : [...old, id],
              )
            }
          >
            <span lang="zh-CN">{phrase.hanzi}</span>
            {(showEnglish || showPinyin) && (
              <span className={s.gloss}>
                {showPinyin && <span>{phrase.pinyin}</span>}
                {showEnglish && phrase.meaning}
              </span>
            )}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div
      className={s.thread}

      role="log"
      aria-label="Chat with Huahua"
    >
      {previous && (
        <>
          {message("previousQuestion", previous.turn.huahua)}
          {message(
            "previousReply",
            previous.turn.choices.find((p) => p.id === previous.replyId),
            true,
          )}
        </>
      )}
      {question && message("question", turn.huahua)}
      {!question && !replyId && (
        <div data-testid="chat-empty" className={s.empty}>
          Start the conversation with Huahua
        </div>
      )}
      {replyId && (
        <>
          {message(
            "sent",
            turn.choices.find((p) => p.id === replyId),
            true,
          )}
          <div className={s.delivered}>
            Delivered <CheckCheck size={14} aria-hidden />
          </div>
          {typing ? (
            <div role="status" className={s.typing}>
              <Avatar />
              <span className="sr-only">Huahua is typing…</span>
              <i />
              <i />
              <i />
            </div>
          ) : (
            message("response", turn.responses[replyId])
          )}
        </>
      )}
    </div>
  );
}
