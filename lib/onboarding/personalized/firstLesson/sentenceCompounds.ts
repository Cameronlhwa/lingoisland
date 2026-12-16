/** Phrase boundaries for onboarding construction, independent of word-level teaching. */
export function compoundOnboardingParts(parts: readonly string[]): string[] {
 const text = parts.join("");
 // Keep the entire besides frame and the subject + addition marker together.
 const besides = text.match(/^(除了.+?以外)(我们还|我还)(.+)$/);
 if (besides) return besides.slice(1);
 const detail = text.match(/^(.+?)很(.+?)而且很(.+)$/);
 if (detail) return [detail[1], `很${detail[2]}`, "而且", `很${detail[3]}`];
 // Paired viewpoint expressions and their complete clauses are already authored.
 if (parts[0] === "在我看来" || parts[0] === "一方面") return [...parts];
 if (parts.includes("比") && parts.includes("更")) {
  const groups: string[] = []; let i = 0;
  if (parts[0] === "我觉得") { groups.push(parts[0]); i++; }
  while (i < parts.length) {
   if (parts[i+1] === "比" && parts[i+3] === "更" && parts[i+4]) {
    groups.push(parts[i], parts.slice(i+1,i+3).join(""), parts.slice(i+3,i+5).join("")); i += 5;
   } else { groups.push(parts[i]); i++; }
  }
  return groups;
 }
 if (parts[0] === "你想" && parts.length === 5) return [parts[0]+parts[1], ...parts.slice(2)];
 if (parts[0] === "我" && ["会","不","喜欢"].includes(parts[1])) {
  const prefix = parts[1] === "不" ? 3 : 2;
  return [parts.slice(0,prefix).join(""), ...parts.slice(prefix)];
 }
 if (parts[0] === "你" && parts[1] === "喜欢") return ["你喜欢", ...parts.slice(2)];
 if (/^我(?:今天|明天)$/.test(parts[0]) && parts[1] === "能") {
  const rest = parts.slice(2);
  return [parts[0]+"能", ...rest.map((part,i)=>part==="晚上"&&rest[i+1]==="能"?"晚上能":part).filter((part,i)=>!(part==="能"&&rest[i-1]==="晚上"))];
 }
 if (parts[0] === "我" && ["以前","以后"].includes(parts[2]) && parts[3] === "能") return [parts.slice(0,3).join(""), parts.slice(3).join("")];
 return [...parts];
}
