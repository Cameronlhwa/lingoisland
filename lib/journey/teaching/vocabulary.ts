import type { JourneyWord } from "./types";
export const JOURNEY_VOCABULARY_BATCH_SIZE = 3;
export function journeyVocabulary(words: JourneyWord[], groups: ReadonlyArray<{wordIds:string[]}>, knownIds: readonly string[], index = 0) {
  const byId = new Map(words.map(word => [word.id, word]));
  const orderedIds = Array.from(new Set([...groups.flatMap(group => group.wordIds), ...words.map(word => word.id)]));
  const ordered = orderedIds.flatMap(id => { const word = byId.get(id); return word ? [word] : []; });
  const known = new Set(knownIds);
  const unknown = ordered.filter(word => !known.has(word.id));
  const safeIndex = Math.max(0, Math.min(index, unknown.length - 1));
  const batchStart = Math.floor(safeIndex / JOURNEY_VOCABULARY_BATCH_SIZE) * JOURNEY_VOCABULARY_BATCH_SIZE;
  const batch = unknown.slice(batchStart, batchStart + JOURNEY_VOCABULARY_BATCH_SIZE);
  const review = unknown.slice(0, batchStart).reverse();
  return { ordered, unknown, index: safeIndex, batchStart, batch, quiz: [...batch, ...review.slice(0, JOURNEY_VOCABULARY_BATCH_SIZE - batch.length)] };
}
