import { BarChart3, Clock, Play, RotateCcw } from "lucide-react";
import type { ExamAttempt, PackageSummary } from "../types/cbt";
import { SKD_RULES, SKD_TOTAL_RULE } from "../lib/scoring";
import { withBackgroundElapsed } from "../lib/db";
import { formatClock, formatDateTime, formatDurationShort } from "../lib/format";
import { ThemeToggle } from "./ThemeToggle";

interface HomeViewProps {
  packages: PackageSummary[];
  attempts: ExamAttempt[];
  loading: boolean;
  error: string | null;
  onStartNew: (pkg: PackageSummary) => void;
  onResume: (attempt: ExamAttempt) => void;
  onOpenResult: (attempt: ExamAttempt) => void;
  onOpenHistory: () => void;
}

export function HomeView({
  packages,
  attempts,
  loading,
  error,
  onStartNew,
  onResume,
  onOpenResult,
  onOpenHistory,
}: HomeViewProps) {
  const submitted = attempts.filter((a) => a.status === "submitted" && a.result);
  const passedCount = submitted.filter((a) => a.result?.passed).length;
  const avgScore =
    submitted.length > 0
      ? submitted.reduce((acc, a) => acc + (a.result?.totalScore ?? 0), 0) / submitted.length
      : null;
  const avgSecPerQ =
    submitted.length > 0
      ? submitted.reduce((acc, a) => acc + (a.result?.averageSecondsPerQuestion ?? 0), 0) /
        submitted.length
      : null;
  const latestResult = submitted[0];

  return (
    <div className="min-h-[100dvh] bg-[var(--canvas)] text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-num rounded border border-[var(--line-strong)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--ink)]">
              SKD
            </span>
            <h1 className="text-base font-semibold tracking-tight text-[var(--ink)]">
              CBT CPNS
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={onOpenHistory}
              className="btn-tactile-secondary inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium"
            >
              <BarChart3 className="h-4 w-4 text-[var(--ink-muted)]" />
              <span>Riwayat & Analisa</span>
              {submitted.length > 0 && (
                <span className="font-num rounded bg-[var(--canvas)] px-1.5 py-0.5 text-xs text-[var(--ink-muted)]">
                  {submitted.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {submitted.length > 0 && (
          <section className="mb-8 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Rata-rata skor</p>
                  <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                    {avgScore !== null ? avgScore.toFixed(1) : "-"}
                    <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                      / {SKD_TOTAL_RULE.maxScore}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Lulus passing grade</p>
                  <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                    {passedCount}
                    <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                      / {submitted.length} sesi
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Rata-rata waktu / soal</p>
                  <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                    {avgSecPerQ !== null ? `${avgSecPerQ.toFixed(1)}d` : "-"}
                  </p>
                </div>
                {latestResult?.result && (
                  <div>
                    <p className="text-xs text-[var(--ink-muted)]">Skor terakhir</p>
                    <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                      {latestResult.result.totalScore}
                    </p>
                  </div>
                )}
              </div>

              {latestResult && (
                <button
                  type="button"
                  onClick={() => onOpenResult(latestResult)}
                  className="btn-tactile-secondary self-start whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium sm:self-auto"
                >
                  Lihat hasil terakhir
                </button>
              )}
            </div>
          </section>
        )}

        <section>
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
              Pilih Paket Tryout
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Progres tersimpan otomatis di IndexedDB browser ini.
            </p>
          </div>

          {loading && (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-lg border border-[var(--line)] bg-[var(--surface)]"
                />
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[var(--fail-border)] bg-[var(--fail-bg)] p-4 text-sm text-[var(--fail-ink)]">
              Gagal memuat daftar paket tryout: {error}
            </div>
          )}

          {!loading && !error && packages.length === 0 && (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">
              Belum ada paket tryout dengan file <code>normalized.json</code> di folder{" "}
              <code>to-data/</code>.
            </div>
          )}

          {!loading && !error && packages.length > 0 && (
            <div className="divide-y divide-[var(--line)] overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)]">
              {packages.map((pkg) => {
                const pkgAttempts = attempts.filter((a) => a.packageSlug === pkg.slug);
                const activeSession = pkgAttempts.find((a) => a.status === "in_progress");
                const finished = pkgAttempts.filter((a) => a.status === "submitted" && a.result);
                const bestScore =
                  finished.length > 0
                    ? Math.max(...finished.map((a) => a.result?.totalScore ?? 0))
                    : null;
                const latestFinished = finished[0];
                const answeredInActive = activeSession
                  ? Object.keys(activeSession.answers).length
                  : 0;
                const remainingInActive = activeSession
                  ? Math.max(
                      0,
                      activeSession.durationSeconds -
                        withBackgroundElapsed(activeSession).elapsedSeconds,
                    )
                  : 0;

                return (
                  <article
                    key={pkg.slug}
                    className="flex flex-col gap-4 p-5 transition-colors hover:bg-[var(--surface-muted)]/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[var(--ink)]">{pkg.title}</h3>
                        {activeSession && (
                          <span className="rounded border border-[var(--warn-border)] bg-[var(--warn-bg)] px-2 py-0.5 text-xs font-medium text-[var(--warn-ink)]">
                            Sedang berjalan
                          </span>
                        )}
                        {!activeSession && latestFinished?.result && (
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-medium ${
                              latestFinished.result.passed
                                ? "border-[var(--pass-border)] bg-[var(--pass-bg)] text-[var(--pass-ink)]"
                                : "border-[var(--fail-border)] bg-[var(--fail-bg)] text-[var(--fail-ink)]"
                            }`}
                          >
                            {latestFinished.result.passed ? "Lulus PG" : "Belum lulus"}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
                        <span className="font-num">{pkg.counts.total} soal</span>
                        <span>
                          TWK {pkg.counts.TWK} · TIU {pkg.counts.TIU} · TKP {pkg.counts.TKP}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span className="font-num">{pkg.durationMinutes} menit</span>
                        </span>
                        {pkg.source && (
                          <span>
                            Sumber:{" "}
                            {pkg.source.url ? (
                              <a
                                href={pkg.source.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-[var(--ink)] underline underline-offset-2"
                              >
                                {pkg.source.name}
                              </a>
                            ) : (
                              <span className="font-medium text-[var(--ink)]">{pkg.source.name}</span>
                            )}
                          </span>
                        )}
                      </div>

                      {activeSession && (
                        <p className="mt-2 text-xs text-[var(--ink-muted)]">
                          Progres: <span className="font-num font-medium text-[var(--ink)]">{answeredInActive}/{pkg.counts.total}</span> soal terjawab · sisa waktu{" "}
                          <span className="font-num font-medium text-[var(--ink)]">
                            {formatClock(remainingInActive)}
                          </span>
                        </p>
                      )}

                      {!activeSession && latestFinished?.result && (
                        <p className="mt-2 text-xs text-[var(--ink-muted)]">
                          Terbaik: <span className="font-num font-medium text-[var(--ink)]">{bestScore}</span> · Terakhir:{" "}
                          <span className="font-num font-medium text-[var(--ink)]">{latestFinished.result.totalScore}</span> (
                          {formatDurationShort(latestFinished.result.totalSeconds)}) ·{" "}
                          {formatDateTime(latestFinished.submittedAt ?? latestFinished.updatedAt)}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {activeSession ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onResume(activeSession)}
                            className="btn-tactile inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Lanjutkan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartNew(pkg)}
                            className="btn-tactile-secondary inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Mulai baru</span>
                          </button>
                        </>
                      ) : (
                        <>
                          {latestFinished && (
                            <button
                              type="button"
                              onClick={() => onOpenResult(latestFinished)}
                              className="btn-tactile-secondary whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium"
                            >
                              Hasil
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onStartNew(pkg)}
                            className="btn-tactile inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Kerjakan</span>
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-8 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Ambang Batas SKD CPNS
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              KepmenPANRB No. 674/2026 (ketiga ambang wajib lulus sekaligus)
            </p>
          </div>
          <div className="grid grid-cols-2 divide-y divide-[var(--line)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {(["TWK", "TIU", "TKP"] as const).map((sub) => {
              const r = SKD_RULES[sub];
              return (
                <div key={sub} className="px-5 py-4 odd:border-r odd:border-[var(--line)] sm:odd:border-r-0">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">{sub}</p>
                  <p className="font-num mt-1 text-lg font-semibold text-[var(--ink)]">
                    PG {r.passingGrade}
                    <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                      / {r.maxScore}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {r.questions} soal · {r.minLabel}
                  </p>
                </div>
              );
            })}
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-[var(--ink-muted)]">Total</p>
              <p className="font-num mt-1 text-lg font-semibold text-[var(--ink)]">
                PG {SKD_TOTAL_RULE.passingGrade}
                <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                  / {SKD_TOTAL_RULE.maxScore}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {SKD_TOTAL_RULE.questions} soal · 100 menit
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
