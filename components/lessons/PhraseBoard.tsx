"use client";
import {
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useTileMotion } from "./useTileMotion";
import styles from "./PhraseBoard.module.css";

type Props = {
  words: { label: string; pinyin?: string }[];
  order: number[];
  onChange: (order: number[]) => void;
  locked: boolean;
  ids?: string[];
  tools?: ReactNode;
  hintButton?: ReactNode;
};
const mime = "application/x-lingo-reply";
type Gesture = {
  index: number;
  pointer: number;
  x: number;
  y: number;
  active: boolean;
};
export function PhraseBoard({
  words,
  order,
  onChange,
  locked,
  ids,
  tools,
  hintButton,
}: Props) {
  const { root, move } = useTileMotion<HTMLDivElement>();
  const [pinyin, setPinyin] = useState(false);
  const [over, setOver] = useState<number | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const source = useRef<number | null>(null);
  const tileId = (index: number, placed: boolean) =>
    ids
      ? (placed ? "placed-chunk-" : "build-chunk-") + ids[index]
      : (placed ? "drag-reply-selected-" : "drag-reply-word-") + index;
  const place = (index: number, at = order.length) => {
    if (locked || !Number.isInteger(index) || !words[index]) return;
    const next = order.filter((i) => i !== index);
    next.splice(at, 0, index);
    if (next.length === order.length && next.every((n, i) => n === order[i]))
      return;
    move(tileId(index, order.includes(index)), tileId(index, true));
    onChange(next);
  };
  const remove = (index: number) => {
    if (locked || !order.includes(index)) return;
    move(tileId(index, true), tileId(index, false), "undo");
    onChange(order.filter((n) => n !== index));
  };
  function position(target: Element | null) {
    if (!target || !root.current?.contains(target)) return null;
    if (target.closest("[data-bank]")) return -1;
    if (!target.closest("[data-answer]")) return null;
    const slot = target.closest<HTMLElement>("[data-position]");
    return slot ? Number(slot.dataset.position) : order.length;
  }
  function finish(index: number, at: number | null) {
    source.current = null;
    setOver(null);
    if (at === -1) remove(index);
    else if (at !== null) place(index, at);
  }
  function drop(e: DragEvent) {
    if (
      source.current === null ||
      e.dataTransfer.getData(mime) !== String(source.current)
    )
      return;
    e.preventDefault();
    finish(source.current, position(e.target as Element));
  }
  function startTouch(e: PointerEvent<HTMLButtonElement>, index: number) {
    suppressClick.current = false;
    if (locked || e.pointerType === "mouse" || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      pointer: e.pointerId,
      index,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
  }
  function moveTouch(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.active && Math.hypot(dx, dy) < 7) return;
    g.active = true;
    const tile = e.currentTarget;
    tile.dataset.lifted = "true";
    tile.style.transform = "translate(" + dx + "px," + dy + "px)";
    setOver(position(document.elementFromPoint(e.clientX, e.clientY)));
  }
  function endTouch(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    gesture.current = null;
    if (!g.active) return;
    const at =
      e.type === "pointerup"
        ? position(document.elementFromPoint(e.clientX, e.clientY))
        : null;
    e.currentTarget.style.removeProperty("transform");
    delete e.currentTarget.dataset.lifted;
    suppressClick.current = true;
    finish(g.index, at);
  }
  function tile(index: number, slot?: number) {
    const placed = slot !== undefined;
    const word = words[index];
    return (
      <button
        key={index}
        type="button"
        disabled={locked}
        data-testid={tileId(index, placed)}
        data-position={slot}
        data-target={placed && over === slot}
        className={styles.tile}
        aria-label={(placed ? "Remove " : "Add ") + word.label}
        aria-keyshortcuts={placed ? "ArrowLeft ArrowRight" : undefined}
        draggable={!locked}
        onDragStart={(e) => {
          if (gesture.current) {
            e.preventDefault();
            return;
          }
          source.current = index;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData(mime, String(index));
        }}
        onDragEnd={() => {
          source.current = null;
          setOver(null);
        }}
        onPointerDown={(e) => startTouch(e, index)}
        onPointerMove={moveTouch}
        onPointerUp={endTouch}
        onPointerCancel={endTouch}
        onLostPointerCapture={endTouch}
        onKeyDown={(e) => {
          if (!placed || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
          e.preventDefault();
          place(index, Math.max(0, slot + (e.key === "ArrowLeft" ? -1 : 1)));
        }}
        onClick={(e) => {
          if (e.detail && suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (placed) remove(index);
          else place(index);
        }}
      >
        <span lang="zh-CN">{word.label}</span>
        {pinyin && word.pinyin && <small>{word.pinyin}</small>}
      </button>
    );
  }
  const bank = words
    .map((_, i) => (i + 1) % words.length)
    .filter((i) => !order.includes(i));
  return (
    <div
      ref={root}
      className={styles.board}
      onDragOver={(e) => {
        if (source.current !== null) {
          e.preventDefault();
          setOver(position(e.target as Element));
        }
      }}
      onDragLeave={(e) => {
        if (
          !(e.relatedTarget instanceof Node) ||
          !e.currentTarget.contains(e.relatedTarget)
        )
          setOver(null);
      }}
      onDrop={drop}
    >
      <div className={styles.toolbar}>
        <h3>
          {ids ? "Your sentence" : "Your reply"}{" "}
          <small>
            {order.length} / {words.length}
          </small>
        </h3>
        <button
          type="button"
          aria-pressed={pinyin}
          onClick={() => setPinyin(!pinyin)}
        >
          {pinyin ? "Hide" : "Show"} pinyin
        </button>
        {tools}
      </div>
      <div
        data-answer=""
        data-over={over !== null && over >= 0}
        className={styles.tray}
        data-testid={ids ? "lesson-build-tray" : "drag-reply-answer"}
        role="group"
        aria-label="Your sentence"
      >
        {order.length ? (
          order.map((n, i) => tile(n, i))
        ) : (
          <span>Drop the phrases here</span>
        )}
      </div>
      <span role="status" className="sr-only">
        {order.map((n) => words[n].label).join(" ")}
      </span>
      <div
        data-bank=""
        data-over={over === -1}
        className={styles.bank}
        role="group"
        aria-label="Sentence phrases"
      >
        {bank.map((i) => tile(i))}
      </div>
      {ids && !locked && (
        <div className={styles.edit}>
          {hintButton}
          {order.length > 0 && (
            <button
              type="button"
              onClick={() => remove(order[order.length - 1])}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
