import type {
  AttemptResult,
  OptionLabel,
  Question,
  Subtest,
  SubtestScore,
} from "../types/cbt";

export const SUBTESTS: Subtest[] = ["TWK", "TIU", "TKP"];

export const SKD_RULES: Record<
  Subtest,
  { questions: number; maxScore: number; passingGrade: number; minLabel: string }
> = {
  TWK: { questions: 30, maxScore: 150, passingGrade: 65, minLabel: "Min. 13 benar" },
  TIU: { questions: 35, maxScore: 175, passingGrade: 80, minLabel: "Min. 16 benar" },
  TKP: { questions: 45, maxScore: 225, passingGrade: 166, minLabel: "Rata-rata 3,69/soal" },
};

export const SKD_TOTAL_RULE = {
  questions: 110,
  maxScore: 550,
  passingGrade: 311,
};

export function getOptionPoint(question: Question, label: OptionLabel | undefined): number {
  if (!label) return 0;
  const opt = question.options.find((o) => o.label === label);
  return opt ? opt.point : 0;
}

export function calculateAttemptResult(
  questions: Question[],
  answers: Record<number, OptionLabel>,
  questionTimes: Record<number, number>,
  elapsedSeconds: number,
): AttemptResult {
  const buckets: Record<Subtest, Question[]> = {
    TWK: [],
    TIU: [],
    TKP: [],
  };

  for (const q of questions) {
    buckets[q.subtest].push(q);
  }

  const subtests = {} as Record<Subtest, SubtestScore>;
  const failedSubtests: Subtest[] = [];
  let totalScore = 0;
  let totalAnswered = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalUnanswered = 0;
  let sumQuestionSeconds = 0;

  for (const subtest of SUBTESTS) {
    const qs = buckets[subtest];
    const rule = SKD_RULES[subtest];
    let score = 0;
    let answeredCount = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;
    let subSeconds = 0;

    for (const q of qs) {
      const selected = answers[q.number];
      subSeconds += Math.max(0, questionTimes[q.number] ?? 0);

      if (!selected) {
        unansweredCount += 1;
        continue;
      }

      answeredCount += 1;
      const point = getOptionPoint(q, selected);
      score += point;

      if (subtest === "TKP") {
        if (point === 5) correctCount += 1;
        else wrongCount += 1;
      } else if (selected === q.correctLabel) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }
    }

    const passed = score >= rule.passingGrade;
    if (!passed) failedSubtests.push(subtest);

    totalScore += score;
    totalAnswered += answeredCount;
    totalCorrect += correctCount;
    totalWrong += wrongCount;
    totalUnanswered += unansweredCount;
    sumQuestionSeconds += subSeconds;

    subtests[subtest] = {
      subtest,
      score,
      maxScore: rule.maxScore,
      passingGrade: rule.passingGrade,
      passed,
      totalQuestions: qs.length,
      answeredCount,
      correctCount,
      wrongCount,
      unansweredCount,
      averagePoint: subtest === "TKP" && qs.length > 0 ? score / qs.length : undefined,
      totalSeconds: subSeconds,
      averageSecondsPerQuestion: qs.length > 0 ? subSeconds / qs.length : 0,
    };
  }

  const effectiveTotalSeconds = Math.max(elapsedSeconds, sumQuestionSeconds);
  const totalQuestions = questions.length;

  return {
    totalScore,
    maxTotalScore: SKD_TOTAL_RULE.maxScore,
    passingTotal: SKD_TOTAL_RULE.passingGrade,
    passed: failedSubtests.length === 0,
    failedSubtests,
    subtests,
    totalSeconds: effectiveTotalSeconds,
    averageSecondsPerQuestion: totalQuestions > 0 ? sumQuestionSeconds / totalQuestions : 0,
    answeredCount: totalAnswered,
    unansweredCount: totalUnanswered,
    correctCount: totalCorrect,
    wrongCount: totalWrong,
  };
}
