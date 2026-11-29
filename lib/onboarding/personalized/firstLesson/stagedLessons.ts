import type { OnboardingAnswers } from "../flow";
import type { GoalKey } from "../goals";
import type { AuthoredLesson, BuildPrompt, ChatTurn, LessonPhrase } from "./types";
import type { CurriculumPractice, GrammarCard, WritingPractice } from "./curriculum";
import type { BudgetCourse } from "./budgetCourseContent";
import { phrase as w } from "./advancedTopics";
import { placementSentenceProbes } from "./placementSentenceProbes";

type Pair = readonly [string, string];
type PlanningTopic = { activities: readonly [Pair, Pair]; event: Pair; last: Pair };
const PLANS: Record<GoalKey, PlanningTopic> = {
 heritage: { activities: [["回家", "go home"], ["做饭", "cook"]], event: ["吃饭", "eat"], last: ["帮忙", "help"] },
 work: { activities: [["开会", "attend a meeting"], ["加班", "work overtime"]], event: ["下班", "finish work"], last: ["休息", "rest"] },
 school: { activities: [["上课", "attend class"], ["复习", "review"]], event: ["考试", "take an exam"], last: ["练习", "practise"] },
 travel: { activities: [["出发", "set off"], ["入住", "check in"]], event: ["到达", "arrive"], last: ["休息", "rest"] },
 everyday: { activities: [["跑步", "go running"], ["买菜", "buy groceries"]], event: ["吃饭", "eat"], last: ["散步", "take a walk"] },
 other: { activities: [["学习", "study"], ["练习", "practise"]], event: ["上课", "attend class"], last: ["休息", "rest"] },
};
type OptionsTopic = { options: readonly [Pair, Pair]; qualities: readonly [Pair, Pair]; verb: Pair };
const OPTIONS: Record<GoalKey, OptionsTopic> = {
 heritage: { options: [["饺子", "dumplings"], ["面条", "noodles"]], qualities: [["好吃", "tasty"], ["清淡", "light in flavour"]], verb: ["吃", "eat"] },
 work: { options: [["线上会议", "online meetings"], ["线下会议", "in-person meetings"]], qualities: [["方便", "convenient"], ["高效", "efficient"]], verb: ["参加", "attend"] },
 school: { options: [["中文课", "Chinese classes"], ["文化课", "culture classes"]], qualities: [["实用", "practical"], ["有趣", "interesting"]], verb: ["上", "take"] },
 travel: { options: [["地铁", "the subway"], ["公交车", "the bus"]], qualities: [["方便", "convenient"], ["便宜", "inexpensive"]], verb: ["坐", "take"] },
 everyday: { options: [["电影", "movies"], ["演出", "live shows"]], qualities: [["便宜", "inexpensive"], ["精彩", "wonderful"]], verb: ["看", "watch"] },
 other: { options: [["中文", "Chinese"], ["英文", "English"]], qualities: [["有用", "useful"], ["有趣", "interesting"]], verb: ["学", "learn"] },
};
const ADDITIONS: Record<GoalKey, OptionsTopic> = {
 ...OPTIONS,
 everyday: {...OPTIONS.everyday, qualities: [["有趣", "interesting"], ["精彩", "wonderful"]]},
 heritage: { options: [["春节", "Chinese New Year"], ["中秋节", "Mid-Autumn Festival"]], qualities: [["热闹", "lively"], ["有意义", "meaningful"]], verb: ["庆祝", "celebrate"] },
};
type ViewTopic = { words: readonly [Pair, Pair, Pair, Pair]; issue: Pair; opinion: Pair; benefit: Pair; cost: Pair };
const VIEWS: Record<GoalKey, ViewTopic> = {
 heritage: { words: [["传统", "traditions"], ["习惯", "customs / habits"], ["联系", "connection / contact"], ["压力", "pressure"]], issue: ["家里的传统和习惯应该改变吗？", "Should family traditions and customs change?"], opinion: ["传统和习惯可以改变", "traditions and customs can change"], benefit: ["传统让家人保持联系", "traditions keep family members connected"], cost: ["有些习惯会带来压力", "some customs can bring pressure"] },
 work: { words: [["员工", "employees"], ["地点", "location"], ["灵活", "flexible"], ["交流", "communication"]], issue: ["员工应该自己选择工作地点吗？", "Should employees choose where they work?"], opinion: ["员工应该自己选择工作地点", "employees should choose where they work"], benefit: ["选择工作地点让工作安排更灵活", "choosing a work location makes work arrangements more flexible"], cost: ["和同事的交流可能变少", "communication with colleagues may decrease"] },
 school: { words: [["学生", "students"], ["课程", "courses"], ["兴趣", "interest"], ["基础", "foundation / basics"]], issue: ["学生应该自己选择课程吗？", "Should students choose their own courses?"], opinion: ["学生应该自己选择课程", "students should choose their own courses"], benefit: ["自己选择能提高学习兴趣", "choosing for yourself can increase interest in learning"], cost: ["也要学好基础知识", "it is also necessary to learn the basics well"] },
 travel: { words: [["计划", "plans"], ["行程", "itinerary"], ["效率", "efficiency"], ["自由", "freedom"]], issue: ["旅行的行程需要详细的计划吗？", "Does a travel itinerary need detailed plans?"], opinion: ["行程需要计划，也需要时间休息", "an itinerary needs plans and also time to rest"], benefit: ["计划能提高效率", "plans can improve efficiency"], cost: ["行程太满就没有自由活动的时间", "an overfull itinerary leaves no time for independent activities"] },
 everyday: { words: [["消息", "messages"], ["生活", "life"], ["联系", "connection / contact"], ["空间", "space"]], issue: ["朋友应该每天发消息分享生活吗？", "Should friends message every day to share their lives?"], opinion: ["发消息分享生活很好，也要有时间休息", "sharing life through messages is good, and people also need time to rest"], benefit: ["发消息能让朋友保持联系", "messaging can keep friends connected"], cost: ["每个人也需要自己的空间", "everyone also needs their own space"] },
 other: { words: [["应用", "apps"], ["语言", "language"], ["方便", "convenient"], ["交流", "communication"]], issue: ["学习语言应该只用手机应用吗？", "Should language learning rely only on phone apps?"], opinion: ["学习语言不能只用手机应用", "learning languages should involve more than phone apps"], benefit: ["用手机学习很方便", "learning on a phone is convenient"], cost: ["我们也需要和别人交流", "we also need to communicate with others"] },
};
const comparative = (meaning: string) => ({"tasty":"tastier","inexpensive":"cheaper","light in flavour":"lighter in flavour"} as Record<string,string>)[meaning] ?? `more ${meaning}`;
function build(result: LessonPhrase, pieces: string[], prompt = result.meaning): BuildPrompt {
 const chunks = pieces.map((label, i) => ({ id: `part-${i}`, label, pinyin: w(label, "").pinyin }));
 return { prompt, result, chunks, order: chunks.map(c => c.id) };
}
function writing(prompt: string, sample: LessonPhrase, required: string[], hint: string, completion?: WritingPractice["completion"]): WritingPractice {
 return { kind: "writing", prompt, sample, required, hint, completion,
  rubric: `${prompt} Use the required expressions in their natural order and preserve the supplied meaning. Accept natural variations, either opinion where allowed, traditional characters and punctuation differences. Do not require incidental wording from the example.` };
}
function card(id: string, title: string, explanation: string, takeaway: string, examples: LessonPhrase[], keyWords: string[], check: CurriculumPractice, contrast = false): GrammarCard {
 return { id, title, explanation, takeaway, showExplanation: true, format: contrast ? "contrast" : "pattern", checkAfterTeaching: false,
  examples: examples.map((e, i) => ({ ...e, label: i ? "Another example" : "See it in context", keyWords })), check };
}
function turn(question: LessonPhrase, answer: LessonPhrase, wrong: LessonPhrase, response: LessonPhrase, task: string, context: string): ChatTurn {
 return { mission: { context, task }, huahua: question, choices: [wrong, answer], expectedChoiceId: answer.id,
  responses: { [answer.id]: response }, outcomeVisual: { [answer.id]: "check" } };
}
/** Two authored blocks: grammar → single-word slides and matching → one sentence task. No assumed basics enter the word check. */
export function stagedBudgetLesson(tier: 3 | 4 | 5 | 6, goal: GoalKey, variant = 0, _profile?: OnboardingAnswers): BudgetCourse {
 let grammar: LessonPhrase[], topic: LessonPhrase[], cards: GrammarCard[], tasks: CurriculumPractice[];
 let firstBuild: BuildPrompt, secondBuild: BuildPrompt, chat: ChatTurn, followUp: ChatTurn;
 let outcome: string, situation: string, completionLine: string;
 if (tier === 3) {
  const t = PLANS[goal], options = t.activities;
  const [A, B] = options.map(p => w(...p)), E = w(...t.event), D = w(...t.last);
  grammar = [w("能", "can, when circumstances allow"), w("以前", "before / previously"), w("以后", "after / later")]; topic = [A, B, E, D];
  const day = variant ? "明天" : "今天", dayEn = variant ? "tomorrow" : "today";
  const first = goal === "heritage" ? w(`我${day}能${A.hanzi}${B.hanzi}。`, `I can go home to cook ${dayEn}.`)
    : goal === "travel" ? w(`我${day}能${A.hanzi}，晚上能${B.hanzi}。`, `I can set off ${dayEn} and check in in the evening.`)
    : w(`我${day}能${A.hanzi}，也能${B.hanzi}。`, `I can ${A.meaning} and also ${B.meaning} ${dayEn}.`);
  const before = goal === "school" || goal === "other", time = before ? "以前" : "以后";
  const second = w(`我${E.hanzi}${time}能${D.hanzi}。`, `I can ${D.meaning} ${before ? "before" : "after"} I ${E.meaning}.`);
  firstBuild = build(first, goal === "heritage" ? [`我${day}`, "能", A.hanzi, B.hanzi] : goal === "travel" ? [`我${day}`, "能", A.hanzi, "晚上", "能", B.hanzi] : [`我${day}`, "能", A.hanzi, "也能", B.hanzi]);
  secondBuild = build(second, ["我", E.hanzi, time, "能", D.hanzi]);
  tasks = [{ kind: "build", build: firstBuild }, { kind: "build", build: secondBuild }];
  cards = [card("possibility", "Say what you can do", "能 goes before an action when circumstances allow it. Put 不 before 能 for cannot.", "能 + action · 不能 + action", [w("我今天能去。", "I can go today."), w("我今天不能去。", "I cannot go today.")], ["能", "不能"], tasks[0]),
   card("before-after", "Say when it works", "Put the event first, then 以前 (before) or 以后 (after). The timeline is: before → event → after.", "event + 以前 → before · event + 以后 → after", [w("我吃饭以前能去。", "I can go before I eat."), w("我吃饭以后能去。", "I can go after I eat.")], ["以前", "以后"], tasks[1], true)];
  outcome = "Make a plan with Huahua"; situation = `${first.meaning} Huahua is helping you make a plan. ${second.meaning}`;
   // Keep the question within this level's assumed language: alternatives are translated, not a new teaching target.
  const nextQuestion = w(`你什么时候能${D.hanzi}？`, `When can you ${D.meaning}?`);
  chat = turn(w(`你${day}能${A.hanzi}吗？`, `Can you ${A.meaning} ${dayEn}?`), first, w(`我${day}不能${A.hanzi}。`, `I cannot ${A.meaning} ${dayEn}.`), nextQuestion, "Explain what your schedule allows using 能.", situation);
  followUp = turn(nextQuestion, second, w(`我能${D.hanzi}。`, `I can ${D.meaning}.`), w("好，我们就这样安排。", "Great, let's arrange it that way."), `Explain that you can ${D.meaning} ${before ? "before" : "after"} you ${E.meaning}. Use ${time} with 能.`, situation);
  completionLine = "You made a plan in Mandarin.";
 } else if (tier === 4 || tier === 5) {
  const t = (tier === 4 ? OPTIONS : ADDITIONS)[goal], options = variant ? [...t.options].reverse() : t.options;
  const [A, B] = options.map(p => w(...p)), [Q, R] = t.qualities.map(p => w(...p)), V = t.verb[0];
  topic = tier===5 && goal==="heritage" ? [A, B, w(...t.verb), Q, R] : [A, B, Q, R];
  if (tier === 4) {
   grammar = [w("还是", "or, asking someone to choose"), w("或者", "or, offering alternatives"), w("比", "than, in a comparison"), w("更", "more")];
   const question = w(`你想${V}${A.hanzi}还是${B.hanzi}？`, `Would you like to ${t.verb[1]} ${A.meaning} or ${B.meaning}?`);
   const offer = w(`我们可以${V}${A.hanzi}或者${B.hanzi}。`, `We can ${t.verb[1]} ${A.meaning} or ${B.meaning}.`);
   const compare = w(`我觉得${A.hanzi}比${B.hanzi}更${Q.hanzi}，${B.hanzi}比${A.hanzi}更${R.hanzi}。`, `I think ${A.meaning} is ${comparative(Q.meaning)} than ${B.meaning}, while ${B.meaning} is ${comparative(R.meaning)} than ${A.meaning}.`);
   firstBuild = build(question, ["你想", V, A.hanzi, "还是", B.hanzi]);
   secondBuild = build(compare, ["我觉得", A.hanzi, "比", B.hanzi, "更", Q.hanzi, B.hanzi, "比", A.hanzi, "更", R.hanzi]);
   tasks = [{ kind: "build", build: firstBuild }, writing(`Compare both options: you find ${A.meaning} ${comparative(Q.meaning)} than ${B.meaning}, but ${B.meaning} ${comparative(R.meaning)} than ${A.meaning}.`, compare, ["比", "更", A.hanzi, B.hanzi, Q.hanzi, R.hanzi], "Put A before 比, B after 比, and 更 before the quality.", { prefix: "我觉得", suffix: "。" })];
   const comparisonTask = tasks[1] as WritingPractice;
   comparisonTask.task = {title:"Compare the two options", question:w(`你觉得${A.hanzi}还是${B.hanzi}更${Q.hanzi}？`, `Which do you think is ${comparative(Q.meaning)}: ${A.meaning} or ${B.meaning}?`), instruction:"Reply using 比 and 更. Share your own opinion.", pattern:"A + 比 + B + 更 + quality"};
   comparisonTask.prompt = `Reply to Huahua about ${A.meaning} and ${B.meaning}. Compare the options using 比 and 更. Either preference and either direction of comparison are valid. The suggested qualities are optional; other natural, relevant qualities are welcome.`;
   comparisonTask.required = ["比","更"];
   cards = [card("choice-or", "Ask for a choice or offer options", "还是 asks the listener to choose. 或者 gives alternatives in a statement.", "Choice question → 还是 · Offer alternatives → 或者", [w("你想喝茶还是水？", "Would you like tea or water?"), w("我们可以喝茶或者水。", "We can drink tea or water.")], ["还是", "或者"], tasks[0], true),
    card("more-comparison", "Explain which option you prefer", "比 names what you compare with. 更 goes before a quality to mean more.", "A + 比 + B + 更 + quality", [w("我觉得这个比那个更好。", "I think this one is better than that one."), w("我觉得那个比这个更好。", "I think that one is better than this one.")], ["比", "更"], tasks[1])];
   outcome = "Choose and compare with Huahua"; situation = `Offer two options and compare their different advantages. For this practice, you prefer ${A.meaning}, which you find ${comparative(Q.meaning)}; ${B.meaning} is ${comparative(R.meaning)}. These are the example speaker’s opinions.`;
   const next = w(`你更想${V}哪一个？为什么？`, `Which would you rather ${t.verb[1]}, and why?`);
   const recommendation = w(`我更想${V}${A.hanzi}，因为我觉得${A.hanzi}比${B.hanzi}更${Q.hanzi}。`, `I would rather ${t.verb[1]} ${A.meaning}, because I think ${A.meaning} is ${comparative(Q.meaning)} than ${B.meaning}.`);
   chat = turn(w("我们有什么选择？", "What options do we have?"), offer, w(`我只想${V}${A.hanzi}。`, `I only want to ${t.verb[1]} ${A.meaning}.`), next, "Offer both options in a statement using 或者.", situation);
   followUp = turn(next, recommendation, w(`我更想${V}${A.hanzi}。`, `I would rather ${t.verb[1]} ${A.meaning}.`), w(`好，那我们就${V}${A.hanzi}吧。`, `Great. Let’s ${t.verb[1]} ${A.meaning}.`), "Explain your preference using 比…更… to compare the options.", situation);
   completionLine = "You compared options and made a recommendation.";
  } else {
   grammar = [w("除了", "besides"), w("以外", "apart from / outside"), w("还", "also"), w("而且", "and also / moreover")];
   const addition = w(`除了${A.hanzi}以外，我们还${V}${B.hanzi}。`, `Besides ${A.meaning}, we also ${t.verb[1]} ${B.meaning}.`);
   const detail = w(`我觉得${B.hanzi}很${Q.hanzi}，而且很${R.hanzi}。`, `I think ${B.meaning} is ${Q.meaning} and also ${R.meaning}.`);
   firstBuild = build(addition, ["除了", A.hanzi, "以外", "我们还", V, B.hanzi]);
   secondBuild = build(detail, ["我觉得", B.hanzi, "很", Q.hanzi, "而且", "很", R.hanzi]);
   tasks = [writing(`Combine the two facts: we ${t.verb[1]} ${A.meaning}, and we also ${t.verb[1]} ${B.meaning}. Use 除了…以外，还….`, addition, ["除了", "以外", "还", A.hanzi, B.hanzi], "Keep both facts: 除了 + first item + 以外，subject + 还 + second action."),
    writing(`Describe ${B.meaning} as ${Q.meaning}, then add that it is ${R.meaning} using 而且.`, detail, ["而且", B.hanzi, Q.hanzi, R.hanzi], "Make a statement, then use 而且 to add a related detail.")];
   (tasks[0] as WritingPractice).warmup = {
    sentence: goal==="heritage" ? w(`除了生日以外，我们还庆祝${B.hanzi}。`, `Besides birthdays, we also celebrate ${B.meaning}.`) : addition,
    fragments:["",goal==="heritage"?"生日":A.hanzi,"，我们",`${V}${B.hanzi}。`],answers:grammar.slice(0,3)
   };
   for (let i=0;i<tasks.length;i++) {
    const task=tasks[i] as WritingPractice;
    task.task={title:i===0?"Share another activity":"Add a related detail",question:i===0?w(`除了${A.hanzi}以外，你们还${V}什么？`, `Besides ${A.meaning}, what else do you ${t.verb[1]}?`):w(`你觉得${B.hanzi}怎么样？`, `What do you think of ${B.meaning}?`),instruction:i===0?"Reply using 除了…以外，还…. Give your own answer.":"Reply using 而且 to add another detail.",pattern:i===0?"除了 + A + 以外，subject + 还 + action + B":"First detail + 而且 + another detail"};
    task.prompt=i===0?`Answer what else you ${t.verb[1]} besides ${A.meaning}, using 除了…以外，还…. The suggested second item is optional; any relevant additional item is welcome.`:`Give two related details about ${B.meaning} using 而且. Any natural relevant qualities or opinions are welcome; the suggested qualities are optional.`;
    task.required=i===0?["除了","以外","还"]:["而且"];
   }
   const combine = tasks[0] as WritingPractice;
   const facts = [w(`我们${V}${A.hanzi}。`, `We ${t.verb[1]} ${A.meaning}.`),w(`我们也${V}${B.hanzi}。`, `We also ${t.verb[1]} ${B.meaning}.`)];
   combine.task!.combineFacts = facts;
   combine.task!.instruction = "Combine these two ideas into one sentence using 除了……以外，还…….";
   combine.prompt = `Combine these two facts using 除了…以外，还…: ${facts.map(fact=>fact.hanzi).join(" ")} Keep both facts. Either item may come first.`;
   combine.rubric = `${combine.prompt} Accept either order of the two items, traditional characters, and natural wording variations. Do not accept a reply that omits either fact.`;
   combine.required = ["除了","以外","还",A.hanzi,B.hanzi];
   combine.dragAlternatives = [w(`除了${B.hanzi}以外，我们还${V}${A.hanzi}。`, `Besides ${B.meaning}, we also ${t.verb[1]} ${A.meaning}.`)];
   const combineDetails = tasks[1] as WritingPractice;
   const detailFacts = [w(`我觉得${B.hanzi}很${Q.hanzi}。`, `I think ${B.meaning} is ${Q.meaning}.`),w(`我觉得${B.hanzi}很${R.hanzi}。`, `I think ${B.meaning} is ${R.meaning}.`)];
   combineDetails.task!.combineFacts = detailFacts;
   combineDetails.task!.instruction = "Combine these two ideas into one sentence using 而且.";
   combineDetails.prompt = `Combine these two facts using 而且: ${detailFacts.map(fact=>fact.hanzi).join(" ")} Keep both descriptions. Either description may come first.`;
   combineDetails.rubric = `${combineDetails.prompt} Accept either order of the descriptions, traditional characters, and natural wording variations. Do not accept a reply that omits either description.`;
   combineDetails.required = ["而且",B.hanzi,Q.hanzi,R.hanzi];
   combineDetails.dragAlternatives = [w(`我觉得${B.hanzi}很${R.hanzi}，而且很${Q.hanzi}。`, `I think ${B.meaning} is ${R.meaning} and also ${Q.meaning}.`)];
   cards = [card("besides-frame", "Add another thing you do", "除了…以外 sets up the first item. 还 adds another. Both are included.", "除了 + A + 以外，subject + 还 + B", [w("除了茶以外，我还喜欢水。", "Besides tea, I also like water."), w("除了看书以外，我还喜欢写字。", "Besides reading, I also like writing.")], ["除了", "以外", "还"], tasks[0]),
    card("add-detail", "Add a related detail", "而且 connects a statement to an additional related detail. It can strengthen your reason.", "First detail + 而且 + another detail", [w("我喜欢做饭，而且做得不错。", "I like cooking, and I'm pretty good at it."), w("这个很好，而且不贵。", "This is good, and it is not expensive.")], ["而且"], tasks[1])];
   outcome = "Share more with Huahua"; situation = `Tell Huahua about both ${A.meaning} and ${B.meaning}. Then describe ${B.meaning} as ${Q.meaning} and ${R.meaning}. You can speak for the example character.`;
   const next = w(`你觉得${B.hanzi}怎么样？`, `What do you think of ${B.meaning}?`);
   chat = turn(w(`除了${A.hanzi}以外，你们还${V}什么？`, `Besides ${A.meaning}, what else do you ${t.verb[1]}?`), addition, w(`我们只${V}${A.hanzi}。`, `We only ${t.verb[1]} ${A.meaning}.`), next, "Include both activities using 除了…以外，还….", situation);
   followUp = turn(next, detail, w(`我觉得${B.hanzi}很${Q.hanzi}。`, `I think ${B.meaning} is ${Q.meaning}.`), w("听起来不错，谢谢你告诉我！", "That sounds good. Thanks for telling me!"), "Add the second related detail with 而且.", situation);
   completionLine = "You shared a fuller answer in Mandarin.";
  }
 } else {
  const t = VIEWS[goal];
  topic = t.words.map(p => w(...p));
  grammar = [w("在我看来", "in my view"), w("一方面", "on one hand"), w("另一方面", "on the other hand")];
  const opinion = w(`在我看来，${t.opinion[0]}。`, `In my view, ${t.opinion[1]}.`);
  const balanced = w(`一方面，${t.benefit[0]}；另一方面，${t.cost[0]}。`, `On one hand, ${t.benefit[1]}; on the other hand, ${t.cost[1]}.`);
  firstBuild = build(opinion, ["在我看来", t.opinion[0]]);
  secondBuild = build(balanced, ["一方面", t.benefit[0], "另一方面", t.cost[0]]);
  tasks = [writing(`Give your view on this question: ${t.issue[1]} Use 在我看来 and ${topic[0].hanzi}、${topic[1].hanzi}. Either opinion is welcome.`, opinion, ["在我看来", topic[0].hanzi, topic[1].hanzi], "Start with 在我看来, then state your position. You may agree or disagree."),
   writing(`Discuss this question: ${t.issue[1]} Write two connected points using 一方面…另一方面…. You could explain that ${t.benefit[1]}, then that ${t.cost[1]}. Include ${topic[2].hanzi} and ${topic[3].hanzi}. Different relevant ideas are welcome.`, balanced, ["一方面", "另一方面", topic[2].hanzi, topic[3].hanzi], `One possible consideration: ${t.benefit[1]}. Another: ${t.cost[1]}. Different relevant ideas are welcome.`)];
  for (let i = 0; i < tasks.length; i++) {
   const task = tasks[i];
   if (task.kind !== "writing") continue;
   task.task = {
   title: i === 0 ? "What do you think?" : "Explain two sides in Mandarin",
   context: t.issue[1],
   question: i === 0 ? w(...t.issue) : w(`${t.issue[0]}你能说说两个方面吗？`, `${t.issue[1]} Can you explain two aspects?`),
   instruction: i === 0 ? "Reply using 在我看来. Either view is welcome." : "Reply using 一方面…另一方面…. Give two related points.",
   ideas: i === 0 ? ["Say whether you agree or disagree. Either view is welcome."] : [t.benefit[1], t.cost[1]],
   pattern: i === 0 ? "在我看来，…" : "一方面，…；另一方面，…",
  };
  }
  cards = [card("state-view", "Say what you think", "在我看来 introduces your own view. Follow it with your opinion.", "在我看来 + your opinion", [w("在我看来，这很重要。", "In my view, this matters."), w("在我看来，我们应该试一试。", "In my view, we should give it a try.")], ["在我看来"], tasks[0]),
   card("two-sides", "Consider two aspects", "一方面 introduces one consideration. 另一方面 adds another. The two points may contrast or simply describe different aspects.", "一方面 + one consideration · 另一方面 + another", [w("一方面，这很方便；另一方面，这也很贵。", "On one hand, this is convenient; on the other, it is expensive.")], ["一方面", "另一方面"], tasks[1], true)];
  outcome = "Explain a balanced view"; situation = `${t.issue[1]} Try explaining a view, then considering two aspects. The example position is not the only valid opinion.`;
  const next = w("你能说说两个方面吗？", "Can you explain two aspects?");
  chat = turn(w(...t.issue), opinion, w(`${t.opinion[0]}。`, `The same opinion without introducing your view: ${t.opinion[1]}.`), next, "Introduce your view using 在我看来. Choose the response that uses the new expression.", situation);
  followUp = turn(next, balanced, w(`一方面，${t.benefit[0]}。`, `On one hand, ${t.benefit[1]}.`), w("谢谢，你把两个方面都说清楚了。", "Thanks. You explained both aspects clearly."), "Develop the view with both 一方面 and 另一方面.", situation);
  completionLine = "You explained a balanced view in Mandarin.";
 }
 // Every upper-level written reply starts with a supported sentence and recorded practice.
 if (tier === 5 || tier === 6) {
  for (const task of tasks) {
   if (task.kind !== "writing" || task.warmup) continue;
   const sentence = task.sample;
   const candidates = [...grammar.filter(word => task.required.includes(word.hanzi)), ...(tier === 5 && task.required.includes("而且") ? topic.slice(-2) : topic)]
    .filter(word => sentence.hanzi.includes(word.hanzi))
    .slice(0, 3)
    .sort((a, b) => sentence.hanzi.indexOf(a.hanzi) - sentence.hanzi.indexOf(b.hanzi));
   const fragments: string[] = [];
   let cursor = 0;
   for (const word of candidates) {
    const index = sentence.hanzi.indexOf(word.hanzi, cursor);
    fragments.push(sentence.hanzi.slice(cursor, index));
    cursor = index + word.hanzi.length;
   }
   fragments.push(sentence.hanzi.slice(cursor));
   task.warmup = {sentence, fragments, answers:candidates};
   // Coordinated nouns and two descriptive qualities are interchangeable; grammar is not.
   const interchangeable = tier === 5 ? topic.slice(-2) : goal === "heritage" && task.required.includes("在我看来") ? topic.slice(0,2) : [];
   const positions = interchangeable.map(word => candidates.findIndex(answer => answer.hanzi === word.hanzi));
   if (positions.length === 2 && positions.every(index => index >= 0)) {
    const order = candidates.map((_, index) => index);
    [order[positions[0]], order[positions[1]]] = [order[positions[1]], order[positions[0]]];
    const hanzi = fragments.map((fragment,index) => fragment + (candidates[order[index]]?.hanzi ?? "")).join("");
    const meaning = tier === 5
     ? sentence.meaning.replace(interchangeable[0].meaning,"__QUALITY__").replace(interchangeable[1].meaning,interchangeable[0].meaning).replace("__QUALITY__",interchangeable[1].meaning)
     : "In my view, customs and traditions can change.";
    task.warmup.alternatives = [{order, sentence:w(hanzi,meaning)}];
   }

  }
 }
 tasks.forEach((task,index)=>{if(task.kind==="writing")task.dragBuild=index===0?firstBuild:secondBuild;});
 const topicSplit = tier===5 && goal==="heritage" ? 3 : 2;
 const topicBlocks = [topic.slice(0,topicSplit),topic.slice(topicSplit)];
 const words = [...grammar, ...topic];

 for (let i = 0; i < tasks.length; i++) {
  const task = tasks[i];
  if (task.kind !== "writing") continue;
  task.task ??= {title: tier === 4 ? "Compare the two options" : i === 0 ? "Combine two facts in Mandarin" : "Add a detail in Mandarin",
   context: task.prompt,
   pattern: tier === 4 ? "A + 比 + B + 更 + quality" : i === 0 ? "除了 + A + 以外，subject + 还 + action + B" : "First detail + 而且 + another detail"};
  task.task.context = task.task.question?.meaning ?? task.task.context;
  const suggested = [...(i===0?grammar.slice(0,tier===4?2:tier===5?3:1):grammar.slice(tier===4?2:tier===5?3:1)),...topicBlocks[i]];
  // Comparisons can draw on both options and both qualities taught across the two blocks.
  task.task.words = Array.from(new Map([...(tier===4 ? [...grammar.slice(2),...topic] : suggested),...topic.filter(word=>task.required.includes(word.hanzi))].map(word=>[word.hanzi,word])).values()).map(word=>({hanzi:word.hanzi,meaning:word.hanzi==="比"?"than":word.meaning}));
  if(tier===6) {
   task.required=i===0?["在我看来"]:["一方面","另一方面"];
   task.prompt=`Answer this question: ${task.task.question!.meaning} ${task.task.instruction} Suggested topic words and example ideas are optional. Accept different relevant opinions and points.`;
  }
  task.rubric=`${task.prompt} Use the required grammar naturally. Judge relevance and Mandarin expression, not agreement with the example. Accept natural variations, traditional characters, punctuation differences, and synonyms for optional suggested vocabulary. Do not require incidental wording from the example.`;
 }

 const lesson: AuthoredLesson = {
  id: `conversation-v3-${tier}-${goal}-${variant}${tier===5&&goal==="heritage"?"-celebrate":""}`, route: goal === "travel" ? "travel" : goal === "work" || goal === "school" ? "work" : "social",
  band: tier === 3 ? "elementary" : tier === 4 ? "intermediate" : "advanced", outcome, situation, skill: cards[0].explanation,
  huahuaPose: "coaching", targets: [firstBuild.result, secondBuild.result], match: words.map(p => ({ ...p, label: p.meaning, visual: "word" })),
  build: firstBuild, transferBuild: secondBuild, sentenceWords: words, questionWords: [chat.huahua, followUp.huahua], starter: w("我", "I"),
  mission: situation, speakTargetId: firstBuild.result.id, chat, completionLine,
  curriculum: { cards, practices: tasks, blocks: cards.map((c, i) => ({ id: c.id, card: c, grammar: i === 0 ? grammar.slice(0,tier===4?2:tier===5?3:1) : grammar.slice(tier===4?2:tier===5?3:1), words: topicBlocks[i], practice: tasks[i] })),
   vocabularyGroups: [{ id: "core", title: "Useful expressions", wordIds: grammar.map(p => p.id) }, { id: "personalized", title: "Words for your goal", wordIds: topic.map(p => p.id) }],
   pronunciation: false, vocabularyMatching: true, checksAfterTeaching: false, followUp,
   note: { title: "You used both patterns", text: `${cards[0].takeaway}\n${cards[1].takeaway}` } },
  template: { id: `conversation-v3-${tier}`, tier, scene: situation, teaching: words, incomingTeaching: [], construction: cards[0].explanation, shortRoute: true, quizPairs: [] },
 };
 return { ...lesson, budget: { revision: "budget-v1", tier, variant, goal, grammarIds: grammar.map(p => p.id), topicIds: topic.map(p => p.id), prerequisiteIds: [], foundationIds: [], words, probes: placementSentenceProbes(lesson, tier) } };
}
