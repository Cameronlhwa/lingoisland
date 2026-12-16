"use client";

import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { playInteractionSound, prepareInteractionSounds } from "@/lib/audio/interactionSounds";
import { useRef, useState, type PointerEvent } from "react";
import type { JourneyWord } from "@/lib/journey/teaching/types";
import { celebrateJourneySuccess } from "@/lib/journey/teaching/celebration";
import { JourneyButton, JourneyFeedback } from "./JourneyLessonUI";
import styles from "./JourneyActivities.module.css";

type TouchDrag = { id: string; pointerId: number; x: number; y: number; moved: boolean };

export default function JourneyMatchWords({ words, onComplete }: { words: JourneyWord[]; onComplete: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const activeWord = useRef<string | null>(null);
  const pointer = useRef<TouchDrag | null>(null);
  const suppressClickUntil = useRef(0);
  const matchedIds = useRef(new Set<string>());
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [mistake, setMistake] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragPoint, setDragPoint] = useState<{x:number;y:number}|null>(null);
  const [over, setOver] = useState<string | null>(null);

  const clearDrag = () => { activeWord.current = null; pointer.current = null; setDragging(null); setOver(null); setDragPoint(null); };
  const match = (source: string, target: string) => {
    if (!words.some(word => word.id === source) || matchedIds.current.has(source) || matchedIds.current.has(target)) return;
    setSelected(null);
    if (source !== target) { playInteractionSound("retry"); setMistake(true); return; }
    matchedIds.current.add(source);
    setMatched(Array.from(matchedIds.current)); setMistake(false);
    if (matchedIds.current.size === words.length) celebrateJourneySuccess();
    else playInteractionSound("match");
  };
  const targetAt = (x: number, y: number) => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>("[data-journey-match-target]");
    return target && root.current?.contains(target) && !target.disabled ? target.dataset.journeyMatchTarget ?? null : null;
  };
  const movePointer = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = pointer.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
    if (!drag.moved) playInteractionSound("pickup");
    drag.moved = true; activeWord.current = drag.id;
    setDragging(drag.id); setSelected(drag.id); setMistake(false); setDragPoint({x:event.clientX,y:event.clientY});
    setOver(targetAt(event.clientX, event.clientY));
    event.preventDefault();
  };
  return <div ref={root} data-testid="lesson-match">
    <h2 className={styles.title}>Match the Mandarin to its meaning</h2>
    <p className={styles.description}>Drag a word onto its meaning, or tap a word and then its meaning. You can try again as often as you need.</p>
    <div className="sr-only" role="status">{matched.length} of {words.length} matched.</div>
    <div className={styles.matchGrid} data-ui-sound-managed>
      <div className={styles.matchColumn}>{words.map(word => <button type="button" key={word.id}
        data-testid={`match-tile-${word.id}`} aria-pressed={selected === word.id} disabled={matched.includes(word.id)}
        className={`${styles.matchTile} ${styles.matchSource}`} data-dragging={dragging === word.id}
        aria-label={word.hanzi} data-matched={matched.includes(word.id)} draggable={false}
        onDragStart={event => event.preventDefault()}
        onPointerDown={event => {
          suppressClickUntil.current = 0;
          if (!event.isPrimary || event.button !== 0) return;
          prepareInteractionSounds();
          pointer.current = { id: word.id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
          event.currentTarget.setPointerCapture(event.pointerId);
        }} onPointerMove={movePointer}
        onPointerUp={event => {
          const drag = pointer.current;
          if (!drag || drag.pointerId !== event.pointerId) return;
          if (drag.moved) {
            const target = targetAt(event.clientX, event.clientY);
            if (target) match(drag.id, target);
            suppressClickUntil.current = performance.now() + 400; event.preventDefault();
          }
          clearDrag();
        }} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag}
        onClick={() => {
          if (performance.now() < suppressClickUntil.current) return;
          playInteractionSound("tap");
          setSelected(word.id); setMistake(false);
        }}><span lang={matched.includes(word.id)?undefined:"zh-CN"}>{matched.includes(word.id)?"Matched":word.hanzi}</span></button>)}</div>
      <div className={styles.matchColumn}>{[...words].reverse().map(word => <button type="button" key={word.id}
        data-testid={`match-slot-${word.id}`} data-journey-match-target={word.id} data-drop-active={over === word.id}
        className={styles.matchTile} disabled={matched.includes(word.id)}
        data-matched={matched.includes(word.id)}
        onClick={() => { if (selected) match(selected, word.id); }}>
          {matched.includes(word.id) && <span className={styles.matchPlaced}><span lang="zh-CN">{word.hanzi}</span><Check size={16} aria-hidden /></span>}
          <span>{word.label}</span>
        </button>)}</div>
    </div>
    {dragPoint && dragging && createPortal(
      <div className={styles.matchDragPreview} data-testid="journey-drag-preview" aria-hidden="true" style={{left:dragPoint.x,top:dragPoint.y}}>{words.find(word=>word.id===dragging)?.hanzi}</div>,
      document.body,
    )}
    {mistake && <JourneyFeedback correct={false}>Those do not match. Choose another pair.</JourneyFeedback>}
    <JourneyButton data-testid="lesson-match-continue" disabled={matched.length !== words.length} onClick={onComplete}>Continue</JourneyButton>
  </div>;
}
