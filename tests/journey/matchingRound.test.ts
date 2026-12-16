import assert from "node:assert/strict";
import { test } from "node:test";
import { matchingRound } from "../../lib/journey/matchingRound";

const words = Array.from({ length: 12 }, (_, i) => ({ id: String(i), english: "same label" }));

test("matching samples up to five eligible pairs without changing the word list", () => {
  for (const n of [2, 4, 5, 12]) {
    const eligible = Object.freeze(words.slice(0, n));
    const { chinese, english } = matchingRound(eligible, new Set(), () => 0.99);
    assert.equal(new Set(chinese).size, Math.min(n, 5));
    assert.deepEqual(new Set(english), new Set(chinese));
    assert.notDeepEqual(english, chinese);
    assert.ok(english.every(word => eligible.includes(word)));
  }
  assert.notDeepEqual(matchingRound(words, new Set(), () => 0).chinese,
    matchingRound(words, new Set(), () => 0.99).chinese);
});

test("fresh words come first before filling the round with repeats", () => {
  const recent = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const round = matchingRound(words, recent);
    assert.equal(round.resetRecent, false);
    assert.equal(round.chinese.length, 5);
    round.chinese.forEach(w => recent.add(w.id));
    assert.equal(recent.size, Math.min((i + 1) * 5, words.length));
  }
  assert.equal(matchingRound(words, recent).resetRecent, true);
});
