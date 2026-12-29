import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutGrid,
  X,
} from "lucide-react";
import type {
  ExamAttempt,
  OptionLabel,
  Question,
  Subtest,
  TryoutPackage,
} from "../types/cbt";
import { formatClock } from "../lib/format";
import { RichText } from "./RichText";
import { ImageModal } from "./ImageModal";
import { ThemeToggle } from "./ThemeToggle";

interface ExamViewProps {
  pkg: TryoutPackage;
  initialAttempt: ExamAttempt;
  onSaveAttempt: (attempt: ExamAttempt) => Promise<void>;
  onSubmitAttempt: (attempt: ExamAttempt) => Promise<void>;
  onExit: () => void;
}

type FilterTab = "ALL" | Subtest;

export function ExamView({
  pkg,
  initialAttempt,
  onSaveAttempt,
  onSubmitAttempt,
  onExit,
}: ExamViewProps) {
  const [attempt, setAttempt] = useState<ExamAttempt>(initialAttempt);
  const [filterTab, setFilterTab] = useState<FilterTab>("ALL");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [activeQuestionSeconds, setActiveQuestionSeconds] = useState<number>(
    initialAttempt.questionTimes[initialAttempt.currentQuestion] ?? 0,
  );
  const [previewImg, setPreviewImg] = useState<{ src: string; alt: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const attemptRef = useRef<ExamAttempt>(initialAttempt);
  const tickStartedRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);
  const autoNextTimerRef = useRef<number | null>(null);

  const clearAutoNext = useCallback(() => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearAutoNext, [clearAutoNext]);

  const currentQuestion: Question = useMemo(() => {
    const found = pkg.questions.find((q) => q.number === attempt.currentQuestion);
    return found ?? pkg.questions[0]!;
  }, [pkg.questions, attempt.currentQuestion]);

  const flushElapsed = useCallback((base: ExamAttempt): ExamAttempt => {
    const now = Date.now();
    const deltaSec = Math.floor((now - tickStartedRef.current) / 1000);
    if (deltaSec <= 0) return base;
    tickStartedRef.current += deltaSec * 1000;

    const qNum = base.currentQuestion;
    const prevQTime = base.questionTimes[qNum] ?? 0;
    return {
      ...base,
      elapsedSeconds: Math.min(base.durationSeconds, base.elapsedSeconds + deltaSec),
      questionTimes: {
        ...base.questionTimes,
        [qNum]: prevQTime + deltaSec,
      },
      updatedAt: new Date(now).toISOString(),
    };
  }, []);

  const persist = useCallback(
    async (next: ExamAttempt) => {
      try {
        await onSaveAttempt(next);
        setSaveError(false);
      } catch {
        setSaveError(true);
      }
    },
    [onSaveAttempt],
  );

  const commitUpdate = useCallback(
    (updater: (prev: ExamAttempt) => ExamAttempt, saveImmediately = true) => {
      const flushed = flushElapsed(attemptRef.current);
      const updated = {
        ...updater(flushed),
        updatedAt: new Date().toISOString(),
      };
      attemptRef.current = updated;
      setAttempt(updated);
      setActiveQuestionSeconds(updated.questionTimes[updated.currentQuestion] ?? 0);
      if (saveImmediately) {
        void persist(updated);
      }
    },
    [flushElapsed, persist],
  );

  const handleSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    const finalAttempt = flushElapsed(attemptRef.current);
    attemptRef.current = finalAttempt;
    setAttempt(finalAttempt);
    await onSubmitAttempt(finalAttempt);
  }, [flushElapsed, onSubmitAttempt]);

  const handleExit = useCallback(async () => {
    const flushed = flushElapsed(attemptRef.current);
    attemptRef.current = flushed;
    await persist(flushed);
    onExit();
  }, [flushElapsed, persist, onExit]);

  // 1-second timer tick + auto-save every 5 seconds
  useEffect(() => {
    tickStartedRef.current = Date.now();
    let ticks = 0;

    const interval = window.setInterval(() => {
      if (submittedRef.current) return;
      const next = flushElapsed(attemptRef.current);
      if (next !== attemptRef.current) {
        attemptRef.current = next;
        setAttempt(next);
        setActiveQuestionSeconds(next.questionTimes[next.currentQuestion] ?? 0);
        ticks += 1;

        if (next.elapsedSeconds >= next.durationSeconds) {
          void handleSubmit();
          return;
        }
        if (ticks % 5 === 0) {
          void persist(next);
        }
      }
    }, 1000);

    const handleBeforeUnload = () => {
      const next = flushElapsed(attemptRef.current);
      attemptRef.current = next;
      void onSaveAttempt(next);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        const next = flushElapsed(attemptRef.current);
        attemptRef.current = next;
        void onSaveAttempt(next);
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [flushElapsed, handleSubmit, onSaveAttempt, persist]);

  // Waktu habis saat aplikasi ditutup: langsung kumpulkan.
  useEffect(() => {
    if (initialAttempt.elapsedSeconds >= initialAttempt.durationSeconds) {
      void handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goToQuestion = useCallback(
    (num: number) => {
      clearAutoNext();
      const clamped = Math.max(1, Math.min(pkg.counts.total, num));
      commitUpdate((prev) => ({
        ...prev,
        currentQuestion: clamped,
      }));
      setDrawerOpen(false);
    },
    [clearAutoNext, commitUpdate, pkg.counts.total],
  );

  const selectAnswer = useCallback(
    (label: OptionLabel) => {
      clearAutoNext();
      const qNum = attemptRef.current.currentQuestion;
      const isUnselecting = attemptRef.current.answers[qNum] === label;

      commitUpdate((prev) => {
        const current = prev.answers[prev.currentQuestion];
        const nextAnswers = { ...prev.answers };
        if (current === label) {
          delete nextAnswers[prev.currentQuestion];
        } else {
          nextAnswers[prev.currentQuestion] = label;
        }
        return {
          ...prev,
          answers: nextAnswers,
        };
      });

      if (!isUnselecting && qNum < pkg.counts.total) {
        goToQuestion(qNum + 1);
      }
    },
    [clearAutoNext, commitUpdate, goToQuestion, pkg.counts.total],
  );

  const jumpToNextMatching = useCallback(
    (predicate: (qNumber: number, a: ExamAttempt) => boolean) => {
      const cur = attemptRef.current;
      const total = pkg.counts.total;
      for (let offset = 1; offset <= total; offset += 1) {
        const num = ((cur.currentQuestion - 1 + offset) % total) + 1;
        if (predicate(num, cur)) {
          goToQuestion(num);
          return true;
        }
      }
      return false;
    },
    [goToQuestion, pkg.counts.total],
  );

  const jumpToNextEmpty = useCallback(() => {
    jumpToNextMatching((num, a) => !a.answers[num]);
  }, [jumpToNextMatching]);

  const jumpToNextFlagged = useCallback(() => {
    jumpToNextMatching((num, a) => a.flagged.includes(num));
  }, [jumpToNextMatching]);

  const toggleFlag = useCallback(() => {
    commitUpdate((prev) => {
      const qNum = prev.currentQuestion;
      const isFlagged = prev.flagged.includes(qNum);
      return {
        ...prev,
        flagged: isFlagged ? prev.flagged.filter((n) => n !== qNum) : [...prev.flagged, qNum],
      };
    });
  }, [commitUpdate]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmOpen || previewImg) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      const key = e.key.toUpperCase();
      if (["A", "B", "C", "D", "E"].includes(key)) {
        e.preventDefault();
        selectAnswer(key as OptionLabel);
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goToQuestion(attemptRef.current.currentQuestion + 1);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToQuestion(attemptRef.current.currentQuestion - 1);
        return;
      }
      if (key === "R") {
        e.preventDefault();
        toggleFlag();
        return;
      }
      if (key === "N") {
        e.preventDefault();
        jumpToNextEmpty();
        return;
      }
      if (key === "G") {
        e.preventDefault();
        jumpToNextFlagged();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen, goToQuestion, jumpToNextEmpty, jumpToNextFlagged, previewImg, selectAnswer, toggleFlag]);

  const remainingSeconds = Math.max(0, attempt.durationSeconds - attempt.elapsedSeconds);
  const lowTime = remainingSeconds <= 600;
  const answeredCount = Object.keys(attempt.answers).length;
  const flaggedSet = useMemo(() => new Set(attempt.flagged), [attempt.flagged]);
  const unansweredCount = pkg.counts.total - answeredCount;
  const currentSelected = attempt.answers[currentQuestion.number];
  const isCurrentFlagged = flaggedSet.has(currentQuestion.number);

  const visibleQuestions = useMemo(() => {
    if (filterTab === "ALL") return pkg.questions;
    return pkg.questions.filter((q) => q.subtest === filterTab);
  }, [filterTab, pkg.questions]);

  const navPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <span className="text-sm font-semibold text-[var(--ink)]">Navigasi Soal</span>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] lg:hidden"
          aria-label="Tutup daftar soal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 border-b border-[var(--line)] px-4 py-3 text-center">
        <div className="rounded border border-[var(--pass-border)] bg-[var(--pass-bg)] px-2 py-1.5">
          <p className="font-num text-sm font-semibold text-[var(--pass-ink)]">{answeredCount}</p>
          <p className="text-[11px] text-[var(--pass-ink)]">Terjawab</p>
        </div>
        <div className="rounded border border-[var(--warn-border)] bg-[var(--warn-bg)] px-2 py-1.5">
          <p className="font-num text-sm font-semibold text-[var(--warn-ink)]">
            {attempt.flagged.length}
          </p>
          <p className="text-[11px] text-[var(--warn-ink)]">Ragu</p>
        </div>
        <div className="rounded border border-[var(--line)] bg-[var(--canvas)] px-2 py-1.5">
          <p className="font-num text-sm font-semibold text-[var(--ink)]">{unansweredCount}</p>
          <p className="text-[11px] text-[var(--ink-muted)]">Kosong</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 border-b border-[var(--line)] px-3 py-2">
        <button
          type="button"
          onClick={jumpToNextEmpty}
          disabled={unansweredCount === 0}
          className="btn-tactile-secondary whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-medium disabled:opacity-40"
          title="Lompat ke soal kosong berikutnya (Shortcut: N)"
        >
          Kosong berikut (N)
        </button>
        <button
          type="button"
          onClick={jumpToNextFlagged}
          disabled={attempt.flagged.length === 0}
          className="btn-tactile-secondary whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-medium disabled:opacity-40"
          title="Lompat ke soal ragu berikutnya (Shortcut: G)"
        >
          Ragu berikut (G)
        </button>
      </div>

      <div className="flex gap-1 border-b border-[var(--line)] px-3 py-2">
        {(["ALL", "TWK", "TIU", "TKP"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterTab(tab)}
            className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
              filterTab === tab
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {tab === "ALL" ? "Semua" : tab}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-5 gap-1.5">
          {visibleQuestions.map((q) => {
            const isActive = q.number === currentQuestion.number;
            const isAnswered = Boolean(attempt.answers[q.number]);
            const isFlag = flaggedSet.has(q.number);

            let cls =
              "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]";
            if (isActive) {
              cls =
                "border-[var(--active-solid)] bg-[var(--active-bg)] text-[var(--active-ink)] font-semibold ring-2 ring-[var(--active-solid)]";
            } else if (isFlag) {
              cls = "border-[var(--warn-solid)] bg-[var(--warn-bg)] text-[var(--warn-ink)] font-semibold";
            } else if (isAnswered) {
              cls = "border-[var(--pass-solid)] bg-[var(--pass-bg)] text-[var(--pass-ink)] font-semibold";
            }

            return (
              <button
                key={q.number}
                type="button"
                onClick={() => goToQuestion(q.number)}
                className={`font-num flex h-9 items-center justify-center rounded border text-xs transition-colors ${cls}`}
                title={`Soal ${q.number} (${q.subtest})${isAnswered ? ` - Jawaban ${attempt.answers[q.number]}` : ""}`}
              >
                {q.number}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[var(--line)] px-4 py-3 text-[11px] leading-relaxed text-[var(--ink-muted)]">
        <kbd className="font-num rounded border border-[var(--line)] bg-[var(--canvas)] px-1">A–E</kbd> pilih/batal ·{" "}
        <kbd className="font-num rounded border border-[var(--line)] bg-[var(--canvas)] px-1">←/→</kbd> pindah ·{" "}
        <kbd className="font-num rounded border border-[var(--line)] bg-[var(--canvas)] px-1">R</kbd> ragu ·{" "}
        <kbd className="font-num rounded border border-[var(--line)] bg-[var(--canvas)] px-1">N</kbd> kosong ·{" "}
        <kbd className="font-num rounded border border-[var(--line)] bg-[var(--canvas)] px-1">G</kbd> ragu berikut
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => void handleExit()}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              title="Simpan & keluar ke beranda"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
            <div className={saveError ? "min-w-0" : "hidden min-w-0 sm:block"}>
              <p className="hidden truncate text-sm font-semibold text-[var(--ink)] sm:block">
                {pkg.title}
              </p>
              <p
                className={`text-[11px] ${
                  saveError ? "font-medium text-[var(--fail-ink)]" : "text-[var(--ink-muted)]"
                }`}
              >
                {saveError ? "Gagal menyimpan" : "Tersimpan otomatis"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[11px] text-[var(--ink-muted)]">Soal ini</p>
              <p className="font-num text-xs font-medium text-[var(--ink)]">
                {formatClock(activeQuestionSeconds)}
              </p>
            </div>
            <div
              className={`rounded-md border px-2.5 py-1 text-right ${
                lowTime
                  ? "border-[var(--fail-border)] bg-[var(--fail-bg)] text-[var(--fail-ink)]"
                  : "border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)]"
              }`}
            >
              <p className="font-num text-sm font-semibold leading-tight">
                {formatClock(remainingSeconds)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] lg:hidden"
            >
              <LayoutGrid className="h-4 w-4" />
              <span className="font-num">{answeredCount}/{pkg.counts.total}</span>
            </button>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="btn-tactile whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium sm:text-sm"
            >
              Selesai
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px] flex-1 gap-5 px-3 py-5 sm:px-5 lg:py-6">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="font-num text-sm font-semibold text-[var(--ink)]">
                  Soal {currentQuestion.number}
                </span>
                <span className="rounded border border-[var(--line)] bg-[var(--canvas)] px-2 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
                  {currentQuestion.subtest} · #{currentQuestion.orderInSubtest}
                </span>
                {currentQuestion.level && (
                  <span className="text-xs text-[var(--ink-muted)]">{currentQuestion.level}</span>
                )}
              </div>
              <span className="font-num text-xs text-[var(--ink-muted)] sm:hidden">
                Waktu soal: {formatClock(activeQuestionSeconds)}
              </span>
            </div>

            <div className="max-w-[70ch] text-[15px] text-[var(--ink)] sm:text-base">
              <RichText
                text={currentQuestion.text}
                onImageClick={(src, alt) => setPreviewImg({ src, alt })}
              />
              {currentQuestion.images.length > 0 && (
                <div className="mt-4 space-y-3">
                  {currentQuestion.images.map((src, i) => (
                    <button
                      key={`${currentQuestion.number}-img-${i}`}
                      type="button"
                      onClick={() =>
                        setPreviewImg({
                          src,
                          alt: `Gambar soal ${currentQuestion.number} (${i + 1})`,
                        })
                      }
                      className="block max-w-full overflow-hidden rounded-md border border-[var(--line)] bg-[var(--media-bg)] p-1.5 hover:border-[var(--line-strong)]"
                      title="Klik untuk memperbesar gambar"
                    >
                      <img
                        src={src}
                        alt={`Gambar soal ${currentQuestion.number} (${i + 1})`}
                        className="max-h-[420px] w-auto max-w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-7 space-y-2.5">
              {currentSelected && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => selectAnswer(currentSelected)}
                    className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--fail-ink)] hover:underline"
                  >
                    Kosongkan pilihan ({currentSelected})
                  </button>
                </div>
              )}
              {currentQuestion.options.map((opt) => {
                const selected = currentSelected === opt.label;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => selectAnswer(opt.label)}
                    className={`flex w-full items-start gap-3.5 rounded-lg border px-4 py-3 text-left transition-colors ${
                      selected
                        ? "border-[var(--active-solid)] bg-[var(--active-bg)] text-[var(--ink)] ring-1 ring-[var(--active-solid)]"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-muted)]/60"
                    }`}
                  >
                    <span
                      className={`font-num mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border text-xs font-semibold ${
                        selected
                          ? "border-[var(--active-solid)] bg-[var(--active-solid)] text-white"
                          : "border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink)]"
                      }`}
                    >
                      {opt.label}
                    </span>
                    <div className="min-w-0 flex-1 text-sm leading-relaxed sm:text-[15px]">
                      {opt.text && !(opt.images.length > 0 && opt.text.trim() === opt.label) && (
                        <RichText
                          text={opt.text}
                          onImageClick={(src, alt) => setPreviewImg({ src, alt })}
                        />
                      )}
                      {opt.images.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {opt.images.map((src, idx) => (
                            <img
                              key={`${opt.label}-img-${idx}`}
                              src={src}
                              alt={`Opsi ${opt.label}`}
                              className="max-h-36 w-auto max-w-full rounded border border-[var(--line)] bg-[var(--media-bg)] object-contain p-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewImg({ src, alt: `Opsi ${opt.label}` });
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => goToQuestion(currentQuestion.number - 1)}
              disabled={currentQuestion.number <= 1}
              className="btn-tactile-secondary inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Sebelumnya</span>
            </button>

            <button
              type="button"
              onClick={toggleFlag}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                isCurrentFlagged
                  ? "border-[var(--warn-solid)] bg-[var(--warn-bg)] text-[var(--warn-ink)]"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Flag className="h-4 w-4" />
              <span>{isCurrentFlagged ? "Ragu-ragu" : "Tandai ragu"}</span>
            </button>

            {currentQuestion.number < pkg.counts.total ? (
              <button
                type="button"
                onClick={() => goToQuestion(currentQuestion.number + 1)}
                className="btn-tactile inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="btn-tactile whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium"
              >
                Selesai & Nilai
              </button>
            )}
          </div>
        </main>

        <aside className="hidden w-[290px] shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)] lg:sticky lg:top-[4.75rem] lg:block lg:h-[calc(100dvh-6.25rem)]">
          {navPanel}
        </aside>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/40 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="h-full w-[min(320px,88vw)] bg-[var(--surface)] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {navPanel}
          </div>
        </div>
      )}

      {/* Submit Confirmation */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi selesai ujian"
        >
          <div className="w-full max-w-md rounded-lg border border-[var(--line)] bg-[var(--surface)] p-6">
            <h2 className="text-base font-semibold text-[var(--ink)]">Selesaikan tryout?</h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Pastikan Anda sudah memeriksa semua jawaban sebelum nilai dihitung.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded border border-[var(--pass-border)] bg-[var(--pass-bg)] p-2.5">
                <p className="font-num text-lg font-semibold text-[var(--pass-ink)]">
                  {answeredCount}
                </p>
                <p className="text-xs text-[var(--pass-ink)]">Terjawab</p>
              </div>
              <div className="rounded border border-[var(--warn-border)] bg-[var(--warn-bg)] p-2.5">
                <p className="font-num text-lg font-semibold text-[var(--warn-ink)]">
                  {attempt.flagged.length}
                </p>
                <p className="text-xs text-[var(--warn-ink)]">Ragu</p>
              </div>
              <div className="rounded border border-[var(--line)] bg-[var(--canvas)] p-2.5">
                <p className="font-num text-lg font-semibold text-[var(--ink)]">
                  {unansweredCount}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">Kosong</p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="rounded-md border border-[var(--line)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
              >
                Kembali ke soal
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={submitting}
                className="btn-tactile rounded-md px-4 py-2 text-sm font-medium disabled:opacity-60"
              >
                {submitting ? "Menilai..." : "Ya, Selesai"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ImageModal
        src={previewImg?.src ?? null}
        alt={previewImg?.alt ?? ""}
        onClose={() => setPreviewImg(null)}
      />
    </div>
  );
}
