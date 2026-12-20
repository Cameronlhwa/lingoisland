import { ChevronDown, Lightbulb } from "lucide-react";
import type { ChatTurn } from "@/lib/onboarding/personalized/firstLesson/types";
import s from "./LessonChat.module.css";

export function ChatSituation({
  mission,
  fallback,
}: {
  mission?: ChatTurn["mission"];
  fallback: string;
}) {
  return (
    <details data-testid="lesson-chat-situation" className={s.hint}>
      <summary>
        <Lightbulb size={17} aria-hidden />
        <span data-testid="chat-situation-goal">
          {mission?.task ??
            "Choose the Mandarin reply that fits this situation."}
        </span>
        <ChevronDown size={16} aria-hidden />
      </summary>
      <p data-testid="chat-situation-context">{mission?.context || fallback}</p>
    </details>
  );
}
