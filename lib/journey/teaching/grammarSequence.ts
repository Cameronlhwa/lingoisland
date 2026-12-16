import type { JourneyCurriculum, JourneyGrammarCard, JourneyPractice } from "./types";
export type JourneyGrammarStep =
  | { id: string; kind: "teach"; card: JourneyGrammarCard }
  | { id: string; kind: "check"; card: JourneyGrammarCard; practice: JourneyPractice }
  | { id: string; kind: "practice"; practice: JourneyPractice };
/** Stable IDs are stored in journey_lessons; changing the UI must never reset checkpoints. */
export function grammarSteps(curriculum: JourneyCurriculum): JourneyGrammarStep[] {
  return [
    ...curriculum.cards.flatMap(card => [
      { id: `${card.id}:teach`, kind: "teach" as const, card },
      ...(curriculum.checksAfterTeaching === false || card.checkAfterTeaching === false ? []
        : [{ id: `${card.id}:check`, kind: "check" as const, card, practice: card.check }]),
    ]),
    ...curriculum.practices.map((practice, index) => ({ id: `practice:${index}`, kind: "practice" as const, practice })),
  ];
}
