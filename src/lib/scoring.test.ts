import { expect, test } from "bun:test";
import { calculateAttemptResult } from "./scoring";
import type { OptionLabel, Question, Subtest } from "../types/cbt";

function makeQuestion(number: number, subtest: Subtest, orderInSubtest: number): Question {
  if (subtest === "TKP") {
    return {
      number,
      subtest,
      orderInSubtest,
      text: `Soal TKP ${number}`,
      images: [],
      options: [
        { label: "A", text: "A", images: [], point: 5 },
        { label: "B", text: "B", images: [], point: 4 },
        { label: "C", text: "C", images: [], point: 3 },
        { label: "D", text: "D", images: [], point: 2 },
        { label: "E", text: "E", images: [], point: 1 },
      ],
      correctLabel: "A",
    };
  }
  return {
    number,
    subtest,
    orderInSubtest,
    text: `Soal ${subtest} ${number}`,
    images: [],
    options: [
      { label: "A", text: "A", images: [], point: 5 },
      { label: "B", text: "B", images: [], point: 0 },
      { label: "C", text: "C", images: [], point: 0 },
      { label: "D", text: "D", images: [], point: 0 },
      { label: "E", text: "E", images: [], point: 0 },
    ],
    correctLabel: "A",
  };
}

function makeFullDeck(): Question[] {
  const qs: Question[] = [];
  for (let i = 1; i <= 30; i++) qs.push(makeQuestion(i, "TWK", i));
  for (let i = 1; i <= 35; i++) qs.push(makeQuestion(30 + i, "TIU", i));
  for (let i = 1; i <= 45; i++) qs.push(makeQuestion(65 + i, "TKP", i));
  return qs;
}

test("lulus ketika semua subtes memenuhi passing grade", () => {
  const deck = makeFullDeck();
  const answers: Record<number, OptionLabel> = {};
  const times: Record<number, number> = {};

  for (let i = 1; i <= 13; i++) answers[i] = "A"; // TWK = 65
  for (let i = 31; i <= 46; i++) answers[i] = "A"; // TIU = 80
  for (let i = 66; i <= 96; i++) answers[i] = "A"; // 31 * 5 = 155
  for (let i = 97; i <= 107; i++) answers[i] = "E"; // 11 * 1 = 11 -> TKP = 166
  for (const q of deck) times[q.number] = 30;

  const result = calculateAttemptResult(deck, answers, times, 3300);

  expect(result.subtests.TWK.score).toBe(65);
  expect(result.subtests.TIU.score).toBe(80);
  expect(result.subtests.TKP.score).toBe(166);
  expect(result.totalScore).toBe(311);
  expect(result.passed).toBe(true);
  expect(result.failedSubtests).toEqual([]);
  expect(result.averageSecondsPerQuestion).toBe(30);
});

test("gugur jika TWK di bawah 65 meski total skor tinggi", () => {
  const deck = makeFullDeck();
  const answers: Record<number, OptionLabel> = {};
  const times: Record<number, number> = {};

  for (let i = 1; i <= 12; i++) answers[i] = "A"; // TWK = 60 (< 65)
  for (let i = 31; i <= 65; i++) answers[i] = "A"; // TIU = 175
  for (let i = 66; i <= 110; i++) answers[i] = "A"; // TKP = 225

  const result = calculateAttemptResult(deck, answers, times, 4000);

  expect(result.totalScore).toBe(460);
  expect(result.subtests.TWK.passed).toBe(false);
  expect(result.subtests.TIU.passed).toBe(true);
  expect(result.subtests.TKP.passed).toBe(true);
  expect(result.passed).toBe(false);
  expect(result.failedSubtests).toEqual(["TWK"]);
});

test("menghitung soal kosong dan salah dengan benar", () => {
  const deck = makeFullDeck();
  const answers: Record<number, OptionLabel> = {
    1: "A", // benar
    2: "B", // salah
    66: "B", // TKP 4 poin
  };

  const result = calculateAttemptResult(deck, answers, { 1: 10, 2: 20, 66: 30 }, 100);

  expect(result.subtests.TWK.score).toBe(5);
  expect(result.subtests.TWK.correctCount).toBe(1);
  expect(result.subtests.TWK.wrongCount).toBe(1);
  expect(result.subtests.TWK.unansweredCount).toBe(28);
  expect(result.subtests.TKP.score).toBe(4);
  expect(result.answeredCount).toBe(3);
  expect(result.unansweredCount).toBe(107);
});
