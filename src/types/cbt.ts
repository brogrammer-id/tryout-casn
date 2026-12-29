export type Subtest = "TWK" | "TIU" | "TKP";

export type OptionLabel = "A" | "B" | "C" | "D" | "E";

export interface QuestionOption {
  label: OptionLabel;
  text: string;
  images: string[];
  point: number;
}

export interface Question {
  number: number;
  subtest: Subtest;
  orderInSubtest: number;
  level?: string;
  text: string;
  images: string[];
  options: QuestionOption[];
  correctLabel: OptionLabel;
  explanation?: string;
}

export interface PackageCounts {
  TWK: number;
  TIU: number;
  TKP: number;
  total: number;
}

export interface PackageSource {
  name: string;
  url?: string;
}

export interface TryoutPackage {
  slug: string;
  title: string;
  source?: PackageSource;
  durationMinutes: number;
  counts: PackageCounts;
  questions: Question[];
}

export interface PackageSummary {
  slug: string;
  dataKey?: string;
  title: string;
  source?: PackageSource;
  durationMinutes: number;
  counts: PackageCounts;
}

export interface SubtestScore {
  subtest: Subtest;
  score: number;
  maxScore: number;
  passingGrade: number;
  passed: boolean;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  averagePoint?: number;
  totalSeconds: number;
  averageSecondsPerQuestion: number;
}

export interface AttemptResult {
  totalScore: number;
  maxTotalScore: number;
  passingTotal: number;
  passed: boolean;
  failedSubtests: Subtest[];
  subtests: Record<Subtest, SubtestScore>;
  totalSeconds: number;
  averageSecondsPerQuestion: number;
  answeredCount: number;
  unansweredCount: number;
  correctCount: number;
  wrongCount: number;
}

export type AttemptStatus = "in_progress" | "submitted";

export interface ExamAttempt {
  id: string;
  packageSlug: string;
  packageTitle: string;
  status: AttemptStatus;
  startedAt: string;
  updatedAt: string;
  submittedAt?: string;
  durationSeconds: number;
  elapsedSeconds: number;
  currentQuestion: number;
  answers: Record<number, OptionLabel>;
  flagged: number[];
  questionTimes: Record<number, number>;
  result?: AttemptResult;
}
