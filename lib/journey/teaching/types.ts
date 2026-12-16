/** Persisted journey teaching content. Independent of onboarding placement and experiments. */
export type JourneyPhrase = { id: string; hanzi: string; pinyin: string; meaning: string };
export type JourneyWord = { id: string; hanzi: string; pinyin: string; label: string; visual?: string };
export type JourneyBuild = {
  prompt: string; slotId?: string; options?: JourneyWord[];
  chunks: Array<{ id: string; label: string; pinyin?: string }>;
  order: string[]; result: JourneyPhrase;
};
export type JourneyReading = { title: string; text: string; pinyin: string; translation: string };
export type JourneyWriting = {
  kind: "writing"; prompt: string; hint: string; sample: JourneyPhrase;
  required: string[]; minSentences?: number; maxSentences?: number;
  rubric: string; reading?: JourneyReading;
};
export type JourneyPractice =
  | { kind: "build"; build: JourneyBuild }
  | { kind: "choice"; prompt: string; choices: JourneyPhrase[]; correct?: string; explanation: string; reading?: JourneyReading }
  | { kind: "reading"; reading: JourneyReading }
  | { kind: "vocabulary"; words: JourneyPhrase[] }
  | JourneyWriting;
export type JourneyGrammarCard = {
  id: string; format: "change" | "pattern" | "contrast" | "exchange";
  title: string; explanation: string; detail?: string; takeaway: string;
  examples: Array<JourneyPhrase & {label: string; keyWords?: string[]; context?: string}>;
  check: JourneyPractice; checkAfterTeaching?: boolean;
};
export type JourneyCurriculum = {
  cards: JourneyGrammarCard[]; practices: JourneyPractice[];
  vocabularyGroups: Array<{id: "core" | "personalized"; title: string; wordIds: string[]}>;
  note: {title: string; text: string}; checksAfterTeaching?: boolean; pronunciation?: boolean;
};
