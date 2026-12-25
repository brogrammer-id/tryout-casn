import { ArrowLeft, Trash2 } from "lucide-react";
import type { ExamAttempt } from "../types/cbt";
import { SKD_RULES, SKD_TOTAL_RULE, SUBTESTS } from "../lib/scoring";
import { formatDateTime, formatDurationShort } from "../lib/format";
import { ThemeToggle } from "./ThemeToggle";

interface HistoryViewProps {
  attempts: ExamAttempt[];
  onBack: () => void;
  onOpenResult: (attempt: ExamAttempt) => void;
  onDelete: (id: string) => void;
}

export function HistoryView({ attempts, onBack, onOpenResult, onDelete }: HistoryViewProps) {
  const submitted = attempts
    .filter((a) => a.status === "submitted" && a.result)
    .sort((a, b) => (a.submittedAt ?? a.updatedAt).localeCompare(b.submittedAt ?? b.updatedAt));

  const newestFirst = [...submitted].reverse();

  const totalSessions = submitted.length;
  const passedCount = submitted.filter((a) => a.result?.passed).length;
  const avgTotal =
    totalSessions > 0
      ? submitted.reduce((s, a) => s + (a.result?.totalScore ?? 0), 0) / totalSessions
      : 0;
  const bestTotal =
    totalSessions > 0
      ? Math.max(...submitted.map((a) => a.result?.totalScore ?? 0))
      : 0;
  const avgTimePerQ =
    totalSessions > 0
      ? submitted.reduce((s, a) => s + (a.result?.averageSecondsPerQuestion ?? 0), 0) / totalSessions
      : 0;

  const avgBySubtest = SUBTESTS.map((sub) => {
    const score =
      totalSessions > 0
        ? submitted.reduce((s, a) => s + (a.result?.subtests[sub].score ?? 0), 0) / totalSessions
        : 0;
    const secPerQ =
      totalSessions > 0
        ? submitted.reduce(
            (s, a) => s + (a.result?.subtests[sub].averageSecondsPerQuestion ?? 0),
            0,
          ) / totalSessions
        : 0;
    return { sub, score, secPerQ, rule: SKD_RULES[sub] };
  });

  const maxChartWidth = 640;
  const chartHeight = 190;
  const padX = 36;
  const padY = 20;
  const innerW = maxChartWidth - padX * 2;
  const innerH = chartHeight - padY * 2;

  const scorePoints = submitted.map((a, i) => {
    const x =
      submitted.length === 1 ? padX + innerW / 2 : padX + (i / (submitted.length - 1)) * innerW;
    const score = a.result?.totalScore ?? 0;
    const y = padY + innerH - (score / SKD_TOTAL_RULE.maxScore) * innerH;
    return { x, y, score, passed: Boolean(a.result?.passed), title: a.packageTitle, idx: i + 1 };
  });
  const pgY = padY + innerH - (SKD_TOTAL_RULE.passingGrade / SKD_TOTAL_RULE.maxScore) * innerH;
  const polylinePoints = scorePoints.map((p) => `${p.x},${p.y}`).join(" ");

  const maxSecPoint = Math.max(
    60,
    ...submitted.map((a) => Math.ceil((a.result?.averageSecondsPerQuestion ?? 0) / 10) * 10),
  );
  const timePoints = submitted.map((a, i) => {
    const x =
      submitted.length === 1 ? padX + innerW / 2 : padX + (i / (submitted.length - 1)) * innerW;
    const sec = a.result?.averageSecondsPerQuestion ?? 0;
    const y = padY + innerH - (sec / maxSecPoint) * innerH;
    return { x, y, sec, idx: i + 1 };
  });
  const timePolyline = timePoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="min-h-[100dvh] bg-[var(--canvas)] text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2 py-1.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </button>
          <h1 className="text-sm font-semibold text-[var(--ink)]">Riwayat & Analisa Akumulasi</h1>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {totalSessions === 0 ? (
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">Belum ada riwayat tryout selesai.</p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Kerjakan satu paket tryout dari beranda untuk melihat akumulasi nilai dan analisa waktu.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="btn-tactile mt-5 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium"
            >
              Pilih Tryout
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="text-xs text-[var(--ink-muted)]">Rata-rata Total</p>
                <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                  {avgTotal.toFixed(1)}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">dari maks {SKD_TOTAL_RULE.maxScore}</p>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="text-xs text-[var(--ink-muted)]">Skor Terbaik</p>
                <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">{bestTotal}</p>
                <p className="text-xs text-[var(--ink-muted)]">PG {SKD_TOTAL_RULE.passingGrade}</p>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="text-xs text-[var(--ink-muted)]">Kelulusan PG</p>
                <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                  {Math.round((passedCount / totalSessions) * 100)}%
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {passedCount} dari {totalSessions} sesi
                </p>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="text-xs text-[var(--ink-muted)]">Rata-rata Waktu / Soal</p>
                <p className="font-num mt-1 text-2xl font-semibold text-[var(--ink)]">
                  {avgTimePerQ.toFixed(1)}d
                </p>
                <p className="text-xs text-[var(--ink-muted)]">target ideal 54,5d</p>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Tren Skor Total vs Passing Grade ({SKD_TOTAL_RULE.passingGrade})
                </h2>
                <svg
                  viewBox={`0 0 ${maxChartWidth} ${chartHeight}`}
                  className="mt-4 h-auto w-full"
                  role="img"
                  aria-label="Grafik tren skor total terhadap passing grade"
                >
                  <line
                    x1={padX}
                    y1={pgY}
                    x2={maxChartWidth - padX}
                    y2={pgY}
                    stroke="var(--chart-pg)"
                    strokeDasharray="4 4"
                    strokeWidth="1.2"
                  />
                  <text x={padX} y={pgY - 5} fontSize="10" fill="var(--chart-pg)">
                    PG {SKD_TOTAL_RULE.passingGrade}
                  </text>
                  <line
                    x1={padX}
                    y1={padY + innerH}
                    x2={maxChartWidth - padX}
                    y2={padY + innerH}
                    stroke="var(--chart-grid)"
                    strokeWidth="1"
                  />
                  {scorePoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="var(--chart-line)"
                      strokeWidth="2"
                      points={polylinePoints}
                    />
                  )}
                  {scorePoints.map((p) => (
                    <g key={p.idx}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="4.5"
                        fill={p.passed ? "var(--pass-solid)" : "var(--fail-solid)"}
                        stroke="var(--surface)"
                        strokeWidth="1.5"
                      />
                      <text
                        x={p.x}
                        y={Math.max(12, p.y - 10)}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--ink)"
                      >
                        {p.score}
                      </text>
                      <text
                        x={p.x}
                        y={chartHeight - 4}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--ink-muted)"
                      >
                        #{p.idx}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Rata-rata Waktu per Soal Antar Percobaan (detik)
                </h2>
                <svg
                  viewBox={`0 0 ${maxChartWidth} ${chartHeight}`}
                  className="mt-4 h-auto w-full"
                  role="img"
                  aria-label="Grafik rata-rata waktu per soal"
                >
                  <line
                    x1={padX}
                    y1={padY + innerH}
                    x2={maxChartWidth - padX}
                    y2={padY + innerH}
                    stroke="var(--chart-grid)"
                    strokeWidth="1"
                  />
                  {timePoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="var(--chart-time)"
                      strokeWidth="2"
                      points={timePolyline}
                    />
                  )}
                  {timePoints.map((p) => (
                    <g key={p.idx}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="4.5"
                        fill="var(--chart-time)"
                        stroke="var(--surface)"
                        strokeWidth="1.5"
                      />
                      <text
                        x={p.x}
                        y={Math.max(12, p.y - 10)}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--ink)"
                      >
                        {p.sec.toFixed(0)}d
                      </text>
                      <text
                        x={p.x}
                        y={chartHeight - 4}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--ink-muted)"
                      >
                        #{p.idx}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </section>

            <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5">
              <h2 className="mb-4 text-sm font-semibold text-[var(--ink)]">
                Akumulasi Nilai & Waktu per Subtes
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {avgBySubtest.map(({ sub, score, secPerQ, rule }) => {
                  const pct = Math.min(100, (score / rule.maxScore) * 100);
                  const pgPct = (rule.passingGrade / rule.maxScore) * 100;
                  const passed = score >= rule.passingGrade;
                  return (
                    <div key={sub} className="rounded-md border border-[var(--line)] p-4">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-semibold text-[var(--ink)]">{sub}</span>
                        <span
                          className={`font-num text-xs font-medium ${
                            passed ? "text-[var(--pass-ink)]" : "text-[var(--fail-ink)]"
                          }`}
                        >
                          {passed ? "Di atas PG" : "Di bawah PG"}
                        </span>
                      </div>
                      <p className="font-num mt-1 text-xl font-semibold text-[var(--ink)]">
                        {score.toFixed(1)}
                        <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                          / {rule.maxScore}
                        </span>
                      </p>
                      <div className="relative mt-2.5 h-2 rounded bg-[var(--surface-muted)]">
                        <div
                          className={`h-full rounded ${
                            passed ? "bg-[var(--pass-solid)]" : "bg-[var(--fail-solid)]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <div
                          className="absolute -top-0.5 h-3 w-0.5 bg-[var(--ink)]"
                          style={{ left: `${pgPct}%` }}
                          title={`PG ${rule.passingGrade}`}
                        />
                      </div>
                      <div className="mt-2 flex justify-between text-xs text-[var(--ink-muted)]">
                        <span className="font-num">PG {rule.passingGrade}</span>
                        <span className="font-num">~{secPerQ.toFixed(1)}d / soal</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)]">
              <div className="border-b border-[var(--line)] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">Semua Percobaan</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--line)] bg-[var(--canvas)] text-xs text-[var(--ink-muted)]">
                      <th className="px-5 py-2.5 font-medium">Paket</th>
                      <th className="px-3 py-2.5 font-medium">Total</th>
                      <th className="px-3 py-2.5 font-medium">TWK / TIU / TKP</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium">Waktu</th>
                      <th className="px-3 py-2.5 font-medium">Tanggal</th>
                      <th className="px-5 py-2.5 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {newestFirst.map((attempt) => {
                      const r = attempt.result!;
                      return (
                        <tr
                          key={attempt.id}
                          className="transition-colors hover:bg-[var(--surface-muted)]/50"
                        >
                          <td className="px-5 py-3 font-medium text-[var(--ink)]">
                            {attempt.packageTitle}
                          </td>
                          <td className="font-num px-3 py-3 font-semibold text-[var(--ink)]">
                            {r.totalScore}
                          </td>
                          <td className="font-num px-3 py-3 text-xs text-[var(--ink-muted)]">
                            {r.subtests.TWK.score} / {r.subtests.TIU.score} / {r.subtests.TKP.score}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${
                                r.passed
                                  ? "border-[var(--pass-border)] bg-[var(--pass-bg)] text-[var(--pass-ink)]"
                                  : "border-[var(--fail-border)] bg-[var(--fail-bg)] text-[var(--fail-ink)]"
                              }`}
                            >
                              {r.passed ? "Lulus PG" : `Gagal (${r.failedSubtests.join(", ")})`}
                            </span>
                          </td>
                          <td className="font-num px-3 py-3 text-xs text-[var(--ink-muted)]">
                            {formatDurationShort(r.totalSeconds)} ({r.averageSecondsPerQuestion.toFixed(1)}d/soal)
                          </td>
                          <td className="px-3 py-3 text-xs text-[var(--ink-muted)]">
                            {formatDateTime(attempt.submittedAt ?? attempt.updatedAt)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenResult(attempt)}
                                className="rounded border border-[var(--line)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                              >
                                Detail
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm("Hapus riwayat percobaan ini?")) {
                                    onDelete(attempt.id);
                                  }
                                }}
                                className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--fail-bg)] hover:text-[var(--fail-ink)]"
                                title="Hapus riwayat"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
