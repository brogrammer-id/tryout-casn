import { useCallback, useEffect, useState } from "react";
import type { ExamAttempt, PackageSummary, TryoutPackage } from "./types/cbt";
import {
  createNewAttempt,
  deleteAttempt,
  listAttempts,
  saveAttempt,
  withBackgroundElapsed,
} from "./lib/db";
import { calculateAttemptResult } from "./lib/scoring";
import { HomeView } from "./components/HomeView";
import { ExamView } from "./components/ExamView";
import { ResultView } from "./components/ResultView";
import { HistoryView } from "./components/HistoryView";
import "./index.css";

type ViewState =
  | { name: "home" }
  | { name: "exam"; pkg: TryoutPackage; attempt: ExamAttempt }
  | { name: "result"; attempt: ExamAttempt; pkg: TryoutPackage | null }
  | { name: "history" };

type ParsedRoute =
  | { name: "home" }
  | { name: "history" }
  | { name: "exam"; attemptId: string }
  | { name: "result"; attemptId: string };

function parseHashRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#\/?/, "");
  if (cleaned === "history") return { name: "history" };
  if (cleaned.startsWith("exam/")) {
    const attemptId = decodeURIComponent(cleaned.slice("exam/".length));
    if (attemptId) return { name: "exam", attemptId };
  }
  if (cleaned.startsWith("result/")) {
    const attemptId = decodeURIComponent(cleaned.slice("result/".length));
    if (attemptId) return { name: "result", attemptId };
  }
  return { name: "home" };
}

function toSafeKey(slug: string): string {
  return slug.replace(/[^a-zA-Z0-9_-]/g, "-");
}

function buildHash(view: ViewState): string {
  switch (view.name) {
    case "home":
      return "#/";
    case "history":
      return "#/history";
    case "exam":
      return `#/exam/${encodeURIComponent(view.attempt.id)}`;
    case "result":
      return `#/result/${encodeURIComponent(view.attempt.id)}`;
  }
}

export function App() {
  const [packages, setPackages] = useState<PackageSummary[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewState>({ name: "home" });
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  const navigate = useCallback((next: ViewState, replace = false) => {
    setView(next);
    const nextHash = buildHash(next);
    if (window.location.hash !== nextHash) {
      if (replace) {
        window.history.replaceState(null, "", nextHash);
      } else {
        window.history.pushState(null, "", nextHash);
      }
    }
  }, []);

  const refreshAttempts = useCallback(async () => {
    const items = await listAttempts();
    setAttempts(items);
    return items;
  }, []);

  const fetchPackage = useCallback(async (slug: string): Promise<TryoutPackage> => {
    const safeKey = toSafeKey(slug);
    const res = await fetch(`/data/packages/${safeKey}.json`);
    if (!res.ok) throw new Error(`Gagal memuat paket (${res.status})`);
    return (await res.json()) as TryoutPackage;
  }, []);

  const restoreRoute = useCallback(
    async (savedAttempts: ExamAttempt[], hash: string, isCancelled: () => boolean) => {
      const route = parseHashRoute(hash);
      if (route.name === "home") {
        if (!isCancelled()) setView({ name: "home" });
        return;
      }
      if (route.name === "history") {
        if (!isCancelled()) setView({ name: "history" });
        return;
      }

      const target = savedAttempts.find((a) => a.id === route.attemptId);
      if (!target) {
        if (!isCancelled()) navigate({ name: "home" }, true);
        return;
      }

      if (route.name === "exam") {
        if (target.status === "submitted" && target.result) {
          const pkg = await fetchPackage(target.packageSlug).catch(() => null);
          if (!isCancelled()) navigate({ name: "result", attempt: target, pkg }, true);
          return;
        }
        try {
          const pkg = await fetchPackage(target.packageSlug);
          const adjusted = withBackgroundElapsed(target);
          await saveAttempt(adjusted);
          if (!isCancelled()) setView({ name: "exam", pkg, attempt: adjusted });
        } catch {
          if (!isCancelled()) navigate({ name: "home" }, true);
        }
        return;
      }

      if (route.name === "result") {
        if (target.status !== "submitted" || !target.result) {
          if (!isCancelled()) navigate({ name: "home" }, true);
          return;
        }
        const pkg = await fetchPackage(target.packageSlug).catch(() => null);
        if (!isCancelled()) setView({ name: "result", attempt: target, pkg });
      }
    },
    [fetchPackage, navigate],
  );

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        setLoading(true);
        const [pkgRes, savedAttempts] = await Promise.all([
          fetch("/data/packages.json"),
          listAttempts(),
        ]);
        if (!pkgRes.ok) {
          throw new Error(`HTTP ${pkgRes.status}`);
        }
        const pkgList = (await pkgRes.json()) as PackageSummary[];
        if (cancelled) return;
        setPackages(pkgList);
        setAttempts(savedAttempts);
        setError(null);
        await restoreRoute(savedAttempts, window.location.hash, () => cancelled);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [restoreRoute]);

  useEffect(() => {
    let cancelled = false;
    const onHashChange = () => {
      void (async () => {
        const saved = await listAttempts();
        if (cancelled) return;
        setAttempts(saved);
        await restoreRoute(saved, window.location.hash, () => cancelled);
      })();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [restoreRoute]);

  const handleStartNew = useCallback(
    async (summary: PackageSummary) => {
      try {
        setBusyMessage(`Memuat ${summary.title}...`);
        const pkg = await fetchPackage(summary.slug);
        const newAttempt = createNewAttempt(pkg.slug, pkg.title, pkg.durationMinutes);
        await saveAttempt(newAttempt);
        await refreshAttempts();
        navigate({ name: "exam", pkg, attempt: newAttempt });
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Gagal memulai tryout");
      } finally {
        setBusyMessage(null);
      }
    },
    [fetchPackage, navigate, refreshAttempts],
  );

  const handleResume = useCallback(
    async (attempt: ExamAttempt) => {
      try {
        setBusyMessage(`Melanjutkan ${attempt.packageTitle}...`);
        const pkg = await fetchPackage(attempt.packageSlug);
        const adjusted = withBackgroundElapsed(attempt);
        await saveAttempt(adjusted);
        navigate({ name: "exam", pkg, attempt: adjusted });
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Gagal melanjutkan tryout");
      } finally {
        setBusyMessage(null);
      }
    },
    [fetchPackage, navigate],
  );

  const handleSaveAttempt = useCallback(async (updated: ExamAttempt) => {
    await saveAttempt(updated);
    setAttempts((prev) => {
      const idx = prev.findIndex((a) => a.id === updated.id);
      if (idx === -1) return [updated, ...prev];
      const copy = [...prev];
      copy[idx] = updated;
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }, []);

  const handleSubmitAttempt = useCallback(
    async (finalAttempt: ExamAttempt) => {
      if (view.name !== "exam") return;
      const result = calculateAttemptResult(
        view.pkg.questions,
        finalAttempt.answers,
        finalAttempt.questionTimes,
        finalAttempt.elapsedSeconds,
      );
      const submitted: ExamAttempt = {
        ...finalAttempt,
        status: "submitted",
        submittedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        result,
      };
      await saveAttempt(submitted);
      await refreshAttempts();
      navigate({ name: "result", attempt: submitted, pkg: view.pkg }, true);
    },
    [navigate, refreshAttempts, view],
  );

  const handleOpenResult = useCallback(
    async (attempt: ExamAttempt) => {
      try {
        setBusyMessage("Memuat hasil & pembahasan...");
        const pkg = await fetchPackage(attempt.packageSlug).catch(() => null);
        navigate({ name: "result", attempt, pkg });
      } finally {
        setBusyMessage(null);
      }
    },
    [fetchPackage, navigate],
  );

  const handleDeleteAttempt = useCallback(
    async (id: string) => {
      await deleteAttempt(id);
      await refreshAttempts();
    },
    [refreshAttempts],
  );

  return (
    <>
      {busyMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25">
          <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--ink)]">
            {busyMessage}
          </div>
        </div>
      )}

      {view.name === "home" && (
        <HomeView
          packages={packages}
          attempts={attempts}
          loading={loading}
          error={error}
          onStartNew={(pkg) => void handleStartNew(pkg)}
          onResume={(attempt) => void handleResume(attempt)}
          onOpenResult={(attempt) => void handleOpenResult(attempt)}
          onOpenHistory={() => navigate({ name: "history" })}
        />
      )}

      {view.name === "exam" && (
        <ExamView
          pkg={view.pkg}
          initialAttempt={view.attempt}
          onSaveAttempt={handleSaveAttempt}
          onSubmitAttempt={handleSubmitAttempt}
          onExit={() => {
            void refreshAttempts();
            navigate({ name: "home" });
          }}
        />
      )}

      {view.name === "result" && (
        <ResultView
          attempt={view.attempt}
          pkg={view.pkg}
          allAttempts={attempts}
          onBack={() => navigate({ name: "home" })}
          onOpenHistory={() => navigate({ name: "history" })}
        />
      )}

      {view.name === "history" && (
        <HistoryView
          attempts={attempts}
          onBack={() => navigate({ name: "home" })}
          onOpenResult={(attempt) => void handleOpenResult(attempt)}
          onDelete={(id) => void handleDeleteAttempt(id)}
        />
      )}
    </>
  );
}

export default App;
