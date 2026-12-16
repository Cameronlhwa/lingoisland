export const MATCHING_ROUND_SIZE = 5;

function shuffle<T>(items: readonly T[], random: () => number) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Choose once per round. Keep both columns paired, favoring unseen words. */
export function matchingRound<T extends { id: string }>(
  words: readonly T[],
  recent: ReadonlySet<string>,
  random = Math.random,
) {
  const fresh = shuffle(
    words.filter((w) => !recent.has(w.id)),
    random,
  );
  const repeats = shuffle(
    words.filter((w) => recent.has(w.id)),
    random,
  );
  const chinese = shuffle(
    [...fresh, ...repeats].slice(0, MATCHING_ROUND_SIZE),
    random,
  );
  const english = shuffle(chinese, random);
  if (
    english.length > 1 &&
    english.every((word, i) => word.id === chinese[i].id)
  ) {
    english.push(english.shift()!);
  }
  return { chinese, english, resetRecent: fresh.length === 0 };
}
