"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import PreCourseLoading from "@/components/app/LearnSequence/PreCourseLoading";
import { useLanguage } from "@/contexts/LanguageContext";

type IslandProgress = {
  id: string;
  topic: string;
  status: string;
  word_target: number;
  words_selected?: number;
  sentences_generated?: number;
  sentence_tasks?: number;
};

type IslandResponse = {
  island?: IslandProgress;
  learn_ready?: boolean;
  required_sentence_count?: number;
};

export default function PrepareIslandLessonPage() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const islandId = params.id as string;
  const basePath = pathname.startsWith("/hsk/app") ? "/hsk/app" : "/app";
  const startedGeneration = useRef(false);
  const [data, setData] = useState<IslandResponse | null>(null);
  const { t } = useLanguage();
  const [error, setError] = useState("");

  const mounted = useRef(true);
  const loadRequest = useRef<AbortController | null>(null);
  const generationRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    mounted.current = true;
    startedGeneration.current = false;
    setData(null); setError("");
    return () => {
      mounted.current = false;
      loadRequest.current?.abort(); loadRequest.current = null;
      generationRequest.current?.abort(); generationRequest.current = null;
      startedGeneration.current = false;
    };
  }, [islandId]);
  const load = useCallback(async (): Promise<IslandResponse | null> => {
    if (loadRequest.current) return null;
    const controller = new AbortController(); loadRequest.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`/api/topic-islands/${islandId}`, { cache: "no-store", signal: controller.signal });
      const next = await response.json().catch(() => null) as IslandResponse | null;
      if (!response.ok || !next?.island) throw new Error();
      if (mounted.current && loadRequest.current === controller) setData(next);
      return next;
    } catch {
      if (mounted.current && loadRequest.current === controller) setError(t("We couldn't load this island. Please try again."));
      return null;
    } finally { window.clearTimeout(timer); if (loadRequest.current === controller) loadRequest.current = null; }
  }, [islandId, t]);

  const startOrResume = useCallback(async () => {
    if (startedGeneration.current || !mounted.current) return;
    startedGeneration.current = true;
    setError("");
    const controller = new AbortController(); generationRequest.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 90000);
    try {
      const reviewVocabRaw = searchParams.get("reviewVocab");
      let reviewVocab: unknown;
      try { reviewVocab = reviewVocabRaw ? JSON.parse(reviewVocabRaw) : undefined; } catch { reviewVocab = undefined; }
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const response = await fetch(`/api/topic-islands/${islandId}/generate-batch`, {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ sentenceStyle: searchParams.get("sentenceStyle") ?? undefined, reviewVocab }),
        });
        if (response.ok || response.status === 409) { await load(); return; }
        if (attempt === 1) {
          const result = await response.json().catch(() => null);
          throw new Error(typeof result?.error === "string" ? result.error : t("We couldn't finish the example sentences."));
        }
      }
    } catch (error) {
      if (generationRequest.current === controller) startedGeneration.current = false;
      if (mounted.current && generationRequest.current === controller) setError(controller.signal.aborted ? t("Lesson preparation is taking longer than expected. Please try again.") : (error as Error).message || t("We couldn't prepare the lesson. Please try again."));
    } finally { window.clearTimeout(timer); if (generationRequest.current === controller) generationRequest.current = null; }
  }, [islandId, load, searchParams, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (error || !data?.island || data.island.id !== islandId || data.learn_ready) return;
    if (
      data.island.status === "draft" ||
      data.island.status === "error" ||
      data.island.status === "ready"
    ) {
      void startOrResume();
    }
  }, [data, islandId, startOrResume, error]);

  useEffect(() => {
    if (error || !data || data.learn_ready || data.island?.status === "error") return;
    const interval = window.setInterval(() => void load(), 1_500);
    return () => window.clearInterval(interval);
  }, [data, load, error]);

  useEffect(() => {
    if (!data?.learn_ready || data.island?.id !== islandId) return;
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("reviewVocab");
    nextParams.delete("sentenceStyle");
    const query = nextParams.toString();
    router.replace(
      `${basePath}/topic-islands/${islandId}/learn${query ? `?${query}` : ""}`,
    );
  }, [basePath, data?.learn_ready, islandId, router, searchParams]);

  if (error) {
    return (
      <main className="hsk-app-theme lingo-body flex min-h-screen items-center justify-center bg-white px-4">
        <div className="max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <h1 className="lingo-display text-xl text-red-900">{t("Lesson preparation paused")}</h1>
          <p className="mt-2 text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => {
              startedGeneration.current = false;
              setError("");
              void load().then(next => { if (next?.island && !next.learn_ready) void startOrResume(); });
            }}
            className="mt-5 rounded-xl bg-[var(--lingo-navy)] px-5 py-3 text-sm font-bold text-white"
          >
            {t("Retry preparation")}
          </button>
        </div>
      </main>
    );
  }

  return <PreCourseLoading />;
}
