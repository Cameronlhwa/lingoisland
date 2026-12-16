export type LessonJourneyContext = { journeyId: string; journeyIslandId: string; order: number };

/** Optional story/tone checkpoints do not determine the next teaching lesson. */
export function journeyLessonContinuation(rows: Array<{ step_order: number; completed_at: string | null }>) {
  const lessons = rows.filter(row => row.step_order >= 1 && row.step_order <= 5);
  if (!lessons.length) throw new Error("Could not find the journey lessons");
  const next = lessons.filter(row => !row.completed_at).sort((a, b) => a.step_order - b.step_order)[0];
  return { journeyCompleted: !next, nextIslandOrder: next?.step_order ?? null };
}

/** Complete on the server before starting another island. Safe to retry after a failed handoff. */
export async function continueJourneyLesson(context: LessonJourneyContext, basePath: string, fetcher: typeof fetch = fetch): Promise<string> {
  const post = async (url: string, body: Record<string, unknown>) => {
    const response = await fetcher(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(45000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || "We couldn’t open your next lesson. Please try again.");
    return data;
  };
  const result = await post(`/api/journey/${encodeURIComponent(context.journeyId)}/complete`, { journeyIslandId: context.journeyIslandId });
  if (result.journeyCompleted === true) {
    // HSK advances curriculum units rather than creating free-topic journeys.
    return basePath === "/hsk/app" ? `${basePath}/journey` : `${basePath}/journey/create`;
  }
  const order = result.nextIslandOrder;
  if (!Number.isInteger(order) || order < 1 || order > 5 || order === context.order) throw new Error("Your next lesson could not be found. Please try again.");
  const next = await post(`/api/journey/${encodeURIComponent(context.journeyId)}/start-island`, { order });
  if (typeof next.islandId !== "string" || !next.islandId) throw new Error("Your next lesson is not ready. Please try again.");
  return `${basePath}/topic-islands/${encodeURIComponent(next.islandId)}/learn/preparing?journeyFirst=1`;
}
