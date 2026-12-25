import { useMemo, useState } from "react";
import { ArrowLeft, BarChart3, Clock } from "lucide-react";
import type { ExamAttempt, Question, Subtest, TryoutPackage } from "../types/cbt";
import { getOptionPoint, SUBTESTS } from "../lib/scoring";
import { formatDateTime, formatDurationShort, formatSigned } from "../lib/format";
import { RichText } from "./RichText";
import { ImageModal } from "./ImageModal";
import { ThemeToggle } from "./ThemeToggle";

interface ResultViewProps {
  attempt: ExamAttempt;
  pkg: TryoutPackage | null;
  allAttempts: ExamAttempt[];
  onBack: () => void;
  onOpenHistory: () => void;
}

type ReviewFilter = "ALL" | "WRONG" | "EMPTY" | "FLAGGED" | "SLOWEST" | Subtest;

export function ResultView({
  attempt,
  pkg,
  allAttempts,
  onBack,
  onOpenHistory,
}: ResultViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>("ALL");
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [previewImg, setPreviewImg] = useState<{ src: string; alt: string } | null>(null);

  const result = attempt.result;

  const previousAttempts = useMemo(() => {
    const curTime = attempt.submittedAt ?? attempt.updatedAt;
    return allAttempts.filter(
      (a) =>
        a.status === "submitted" &&
        a.result &&
        a.id !== attempt.id &&
        (a.submittedAt ?? a.updatedAt) <= curTime,
    );
  }, [allAttempts, attempt.id, attempt.submittedAt, attempt.updatedAt]);

  const prevAvgTotal =
    previousAttempts.length > 0
      ? previousAttempts.reduce((s, a) => s + (a.result?.totalScore ?? 0), 0) /
        previousAttempts.length
      : null;
  const prevAvgSecPerQ =
    previousAttempts.length > 0
      ? previousAttempts.reduce((s, a) => s + (a.result?.averageSecondsPerQuestion ?? 0), 0) /
        previousAttempts.length
      : null;

  const flaggedSet = useMemo(() => new Set(attempt.flagged), [attempt.flagged]);

  const slowestQuestions = useMemo(() => {
    if (!pkg) return [];
    return [...pkg.questions]
      .map((q) => ({
        question: q,
        seconds: attempt.questionTimes[q.number] ?? 0,
        selected: attempt.answers[q.number],
        point: getOptionPoint(q, attempt.answers[q.number]),
      }))
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 8);
  }, [attempt.answers, attempt.questionTimes, pkg]);

  const filteredQuestions: Question[] = useMemo(() => {
    if (!pkg) return [];
    if (filter === "ALL") return pkg.questions;
    if (filter === "TWK" || filter === "TIU" || filter === "TKP") {
      return pkg.questions.filter((q) => q.subtest === filter);
    }
    if (filter === "EMPTY") {
      return pkg.questions.filter((q) => !attempt.answers[q.number]);
    }
    if (filter === "FLAGGED") {
      return pkg.questions.filter((q) => flaggedSet.has(q.number));
    }
    if (filter === "WRONG") {
      return pkg.questions.filter((q) => {
        const ans = attempt.answers[q.number];
        if (!ans) return false;
        if (q.subtest === "TKP") return getOptionPoint(q, ans) < 5;
        return ans !== q.correctLabel;
      });
    }
    return [...pkg.questions].sort(
      (a, b) => (attempt.questionTimes[b.number] ?? 0) - (attempt.questionTimes[a.number] ?? 0),
    );
  }, [attempt.answers, attempt.questionTimes, filter, flaggedSet, pkg]);

  if (!result) return null;

  const scoreDelta = prevAvgTotal !== null ? result.totalScore - prevAvgTotal : null;
  const timeDelta = prevAvgSecPerQ !== null ? result.averageSecondsPerQuestion - prevAvgSecPerQ : null;

  return (
    <div className="min-h-[100dvh] bg-[var(--canvas)] text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Beranda</span>
          </button>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={onOpenHistory}
              className="btn-tactile-secondary inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium"
            >
              <BarChart3 className="h-4 w-4 text-[var(--ink-muted)]" />
              <span>Riwayat & Analisa</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <section
          className={`rounded-lg border p-6 ${
            result.passed
              ? "border-[var(--pass-border)] bg-[var(--pass-bg)]"
              : "border-[var(--fail-border)] bg-[var(--fail-bg)]"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {attempt.packageTitle} · {formatDateTime(attempt.submittedAt ?? attempt.updatedAt)}
              </p>
              <h1
                className={`mt-1 text-2xl font-semibold tracking-tight ${
                  result.passed ? "text-[var(--pass-ink)]" : "text-[var(--fail-ink)]"
                }`}
              >
                {result.passed ? "Lulus Passing Grade" : "Belum Lulus Passing Grade"}
              </h1>
              {!result.passed && (
                <p className="mt-1 text-sm text-[var(--fail-ink)]">
                  Ambang belum terpenuhi pada: {result.failedSubtests.join(", ")}.
                </p>
              )}
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-[var(--ink-muted)]">Skor Total</p>
              <p className="font-num text-4xl font-semibold text-[var(--ink)]">
                {result.totalScore}
                <span className="ml-1.5 text-sm font-normal text-[var(--ink-muted)]">
                  / {result.maxTotalScore}
                </span>
              </p>
              {scoreDelta !== null && (
                <p className="font-num mt-0.5 text-xs text-[var(--ink-muted)]">
                  {formatSigned(scoreDelta, 1)} vs rata-rata sebelumnya ({prevAvgTotal?.toFixed(1)})
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {SUBTESTS.map((sub) => {
            const s = result.subtests[sub];
            const pct = Math.min(100, (s.score / s.maxScore) * 100);
            const pgPct = (s.passingGrade / s.maxScore) * 100;
            const gap = s.score - s.passingGrade;
            return (
              <div
                key={sub}
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--ink)]">{sub}</h2>
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-medium ${
                      s.passed
                        ? "border-[var(--pass-border)] bg-[var(--pass-bg)] text-[var(--pass-ink)]"
                        : "border-[var(--fail-border)] bg-[var(--fail-bg)] text-[var(--fail-ink)]"
                    }`}
                  >
                    {s.passed ? "Lulus" : "Gagal"}
                  </span>
                </div>
                <p className="font-num mt-2 text-2xl font-semibold text-[var(--ink)]">
                  {s.score}
                  <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                    / {s.maxScore}
                  </span>
                </p>
                <div className="relative mt-3 h-2 rounded bg-[var(--surface-muted)]">
                  <div
                    className={`h-full rounded ${
                      s.passed ? "bg-[var(--pass-solid)]" : "bg-[var(--fail-solid)]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                  <div
                    className="absolute -top-0.5 h-3 w-0.5 bg-[var(--ink)]"
                    style={{ left: `${pgPct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span className="font-num">PG {s.passingGrade}</span>
                  <span className="font-num">({formatSigned(gap)})</span>
                </div>
                <div className="mt-3 border-t border-[var(--line)] pt-2.5 text-xs text-[var(--ink-muted)]">
                  {sub === "TKP" ? (
                    <p>
                      Rata-rata <span className="font-num font-medium text-[var(--ink)]">{s.averagePoint?.toFixed(2)}</span>/soal · Kosong {s.unansweredCount}
                    </p>
                  ) : (
                    <p>
                      Benar {s.correctCount} · Salah {s.wrongCount} · Kosong {s.unansweredCount}
                    </p>
                  )}
                  <p className="mt-1 inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span className="font-num">
                      {formatDurationShort(s.totalSeconds)} ({s.averageSecondsPerQuestion.toFixed(1)}d/soal)
                    </span>
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink)]">Analisa Waktu Pengerjaan</h2>
            <p className="font-num text-xs text-[var(--ink-muted)]">
              Total {formatDurationShort(result.totalSeconds)} · Rata-rata{" "}
              {result.averageSecondsPerQuestion.toFixed(1)}d/soal
              {timeDelta !== null ? ` (${formatSigned(timeDelta, 1)}d vs sebelumnya)` : ""}
            </p>
          </div>

          {slowestQuestions.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <p className="mb-2 text-xs text-[var(--ink-muted)]">8 soal paling lama dikerjakan:</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {slowestQuestions.map(({ question, seconds, selected, point }) => {
                  const isOk = question.subtest === "TKP" ? point === 5 : selected === question.correctLabel;
                  return (
                    <div
                      key={question.number}
                      className="rounded-md border border-[var(--line)] bg-[var(--canvas)] px-3 py-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-num font-semibold text-[var(--ink)]">
                          No. {question.number} ({question.subtest})
                        </span>
                        <span
                          className={`font-medium ${
                            !selected
                              ? "text-[var(--ink-muted)]"
                              : isOk
                                ? "text-[var(--pass-ink)]"
                                : "text-[var(--fail-ink)]"
                          }`}
                        >
                          {!selected ? "Kosong" : question.subtest === "TKP" ? `${point}p` : isOk ? "Benar" : "Salah"}
                        </span>
                      </div>
                      <p className="font-num mt-1 text-sm font-semibold text-[var(--ink)]">
                        {formatDurationShort(seconds)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {pkg && (
          <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)]">
            <div className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Pembahasan Soal ({filteredQuestions.length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["ALL", "Semua"],
                    ["WRONG", "Salah / <5p"],
                    ["EMPTY", "Kosong"],
                    ["FLAGGED", "Ragu"],
                    ["SLOWEST", "Terlama"],
                    ["TWK", "TWK"],
                    ["TIU", "TIU"],
                    ["TKP", "TKP"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                      filter === key
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border-[var(--line)] text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[var(--line)]">
              {filteredQuestions.map((q) => {
                const selected = attempt.answers[q.number];
                const point = getOptionPoint(q, selected);
                const qSec = attempt.questionTimes[q.number] ?? 0;
                const isCorrect =
                  q.subtest === "TKP" ? point === 5 : selected === q.correctLabel;
                const isOpen = Boolean(expanded[q.number]);

                return (
                  <article key={q.number} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-num font-semibold text-[var(--ink)]">
                          No. {q.number}
                        </span>
                        <span className="rounded border border-[var(--line)] bg-[var(--canvas)] px-1.5 py-0.5 text-[var(--ink-muted)]">
                          {q.subtest}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-medium ${
                            !selected
                              ? "border-[var(--line)] bg-[var(--canvas)] text-[var(--ink-muted)]"
                              : isCorrect
                                ? "border-[var(--pass-border)] bg-[var(--pass-bg)] text-[var(--pass-ink)]"
                                : "border-[var(--fail-border)] bg-[var(--fail-bg)] text-[var(--fail-ink)]"
                          }`}
                        >
                          {!selected
                            ? "Kosong (0)"
                            : q.subtest === "TKP"
                              ? `Jawab ${selected} (${point} poin)`
                              : isCorrect
                                ? `Benar (${selected})`
                                : `Salah (${selected} → Kunci ${q.correctLabel})`}
                        </span>
                        {flaggedSet.has(q.number) && (
                          <span className="rounded border border-[var(--warn-border)] bg-[var(--warn-bg)] px-1.5 py-0.5 text-[var(--warn-ink)]">
                            Ragu
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-num text-xs text-[var(--ink-muted)]">
                          {formatDurationShort(qSec)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded((prev) => ({ ...prev, [q.number]: !prev[q.number] }))
                          }
                          className="text-xs font-medium text-[var(--active-ink)] hover:underline"
                        >
                          {isOpen ? "Tutup" : "Lihat detail"}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="mt-4 space-y-4">
                        <div className="max-w-[70ch] text-sm text-[var(--ink)]">
                          <RichText
                            text={q.text}
                            onImageClick={(src, alt) => setPreviewImg({ src, alt })}
                          />
                          {q.images.map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt={`Gambar soal ${q.number}`}
                              className="mt-2 max-h-72 rounded border border-[var(--line)] bg-[var(--media-bg)] object-contain p-1"
                              onClick={() =>
                                setPreviewImg({ src, alt: `Gambar soal ${q.number}` })
                              }
                            />
                          ))}
                        </div>

                        <div className="space-y-1.5">
                          {q.options.map((opt) => {
                            const isAns = selected === opt.label;
                            const isKey = opt.label === q.correctLabel;
                            return (
                              <div
                                key={opt.label}
                                className={`flex items-start gap-2.5 rounded border px-3 py-2 text-sm ${
                                  isKey
                                    ? "border-[var(--pass-border)] bg-[var(--pass-bg)]"
                                    : isAns
                                      ? "border-[var(--fail-border)] bg-[var(--fail-bg)]"
                                      : "border-[var(--line)] bg-[var(--canvas)]/50"
                                }`}
                              >
                                <span className="font-num font-semibold">{opt.label}.</span>
                                <div className="min-w-0 flex-1">
                                  {opt.text && !(opt.images.length > 0 && opt.text.trim() === opt.label) && (
                                    <span>{opt.text}</span>
                                  )}
                                  {opt.images.map((src, idx) => (
                                    <img
                                      key={idx}
                                      src={src}
                                      alt={`Opsi ${opt.label}`}
                                      className="mt-1 max-h-24 rounded border border-[var(--line)] bg-[var(--media-bg)] object-contain p-0.5"
                                    />
                                  ))}
                                </div>
                                <span className="font-num shrink-0 text-xs text-[var(--ink-muted)]">
                                  {opt.point}p
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="max-w-[70ch] rounded-md border border-[var(--line)] bg-[var(--canvas)] p-4 text-sm text-[var(--ink)]">
                            <p className="mb-1 text-xs font-semibold text-[var(--ink-muted)]">
                              Pembahasan
                            </p>
                            <RichText
                              text={q.explanation}
                              onImageClick={(src, alt) => setPreviewImg({ src, alt })}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <ImageModal
        src={previewImg?.src ?? null}
        alt={previewImg?.alt ?? ""}
        onClose={() => setPreviewImg(null)}
      />
    </div>
  );
}
