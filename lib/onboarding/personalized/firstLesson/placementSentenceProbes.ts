import { pinyin } from "pinyin-pro";
import type { AuthoredLesson, LessonPhrase } from "./types";
import type { CurriculumPractice } from "./curriculum";

type Probe = Extract<CurriculumPractice, { kind: "choice" }> & { correct: string };
const sentence = (hanzi: string, meaning: string): LessonPhrase => ({
  id: hanzi, hanzi: /[。！？]$/.test(hanzi) ? hanzi : `${hanzi}。`, pinyin: pinyin(hanzi), meaning,
});

/** Placement always asks for a complete sentence matching one explicit English meaning. */
export function placementSentenceProbes(lesson: AuthoredLesson, tier: number): Probe[] {
  const build = lesson.build.result, transfer = lesson.transferBuild.result;
  let pairs: [LessonPhrase, LessonPhrase][];
  if (lesson.curriculum?.blocks) {
    const examples: Record<number, [string,string,string,string][]> = {
      3: [["我今天能去。", "I can go today.", "我今天不能去。", "I cannot go today."], ["我吃饭以后能去。", "I can go after I eat.", "我吃饭以前能去。", "I can go before I eat."]],
      4: [["你想喝茶还是水？", "Would you like tea or water?", "我想喝茶或者水。", "I would like tea or water."], ["这个比那个更好。", "This one is better than that one.", "那个比这个更好。", "That one is better than this one."]],
      5: [["除了茶以外，我还喜欢水。", "Besides tea, I also like water.", "我只喜欢茶。", "I only like tea."], ["这个很好，而且不贵。", "This is good, and it is not expensive.", "这个很好，但是很贵。", "This is good, but it is expensive."]],
      6: [["在我看来，这很重要。", "In my view, this matters.", "在小林看来，这很重要。", "In Xiaolin's view, this matters."], ["一方面，这很方便；另一方面，这也很贵。", "On one hand, this is convenient; on the other, it is expensive.", "一方面，这很方便。", "On one hand, this is convenient."]],
    };
    pairs = examples[tier].map(([a,b,c,d]) => [sentence(a,b), sentence(c,d)]);
  } else if (tier === 1 && lesson.id.startsWith("likes-v1-")) {
    pairs = [[build, transfer], [transfer, sentence(transfer.hanzi.replace("吗", "").replace("？", "。"), "The statement, not a question")]];
  } else if (tier === 1) {
    pairs = [[build, transfer], [sentence("大家好！", "Hello, everyone!"), sentence("你好！", "Hello!")]];
  } else if (tier === 2 || tier === 3) {
    const modal = tier === 2 ? "会" : "能";
    pairs = [
      [build, sentence(build.hanzi.replace(modal, `不${modal}`), "The negative statement")],
      [transfer, sentence(transfer.hanzi.replace(`不${modal}`, modal), "The positive statement")],
    ];
  } else {
    const cards = lesson.curriculum!.cards;
    if (tier === 4) {
      pairs = [[cards[0].examples[0], cards[0].examples[1]], [cards[1].examples[1], cards[1].examples[0]]];
    } else if (tier === 5) {
      pairs = [[cards[0].examples[1], cards[0].examples[0]], [cards[1].examples[1], cards[1].examples[0]]];
    } else {
      // Check the advanced frames directly, without a long topic-specific reading task.
      pairs = [
        [sentence("在我看来，这很重要。", "In my view, this is important."), sentence("在小林看来，这很重要。", "In Xiaolin’s view, this is important.")],
        [sentence("一方面，这很方便；另一方面，这也很贵。", "On one hand, this is convenient; on the other, it is expensive."), sentence("在我看来，这很方便。", "In my view, this is convenient.")],
      ];
    }
  }
  return pairs.map(([right, wrong], index) => {
    const correct = { ...sentence(right.hanzi, right.meaning), id: `probe-${index}-correct` };
    const distractor = { ...sentence(wrong.hanzi, wrong.meaning), id: `probe-${index}-other` };
    return {
      kind: "choice", prompt: right.meaning,
      choices: index % 2 ? [distractor, correct] : [correct, distractor],
      correct: correct.id, explanation: `This sentence means “${right.meaning}”`,
    };
  });
}
