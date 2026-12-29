import { existsSync } from "node:fs";
import path from "node:path";

type RawOption = { label: string; teks: string; gambar: string[]; kunci: boolean; poin?: number };
type RawQuestion = {
  nomor: number;
  soal: string;
  gambarSoal: string[];
  opsi: RawOption[];
  pembahasan: string;
  gambarPembahasan: string[];
};

const DIR = import.meta.dir;
const SUBTESTS = ["TWK", "TIU", "TKP"] as const;

const checkImage = (rel: string) => {
  if (!existsSync(path.join(DIR, rel))) throw new Error(`Gambar tidak ditemukan: ${rel}`);
  return rel;
};

const questions: unknown[] = [];
const counts: Record<string, number> = {};
let number = 0;

for (const subtest of SUBTESTS) {
  const raw = (await Bun.file(path.join(DIR, `${subtest.toLowerCase()}.json`)).json()) as RawQuestion[];
  raw.sort((a, b) => a.nomor - b.nomor);
  counts[subtest] = raw.length;

  raw.forEach((q, i) => {
    const keys = q.opsi.filter((o) => o.kunci);
    if (keys.length !== 1) throw new Error(`${subtest} #${q.nomor}: kunci jawaban tidak tunggal`);
    const explanationImages = q.gambarPembahasan.map((img) => `![](${checkImage(img)})`);

    questions.push({
      number: ++number,
      subtest,
      orderInSubtest: i + 1,
      text: q.soal,
      images: q.gambarSoal.map(checkImage),
      options: q.opsi.map((o) => ({
        label: o.label,
        text: o.teks,
        images: o.gambar.map(checkImage),
        point: subtest === "TKP" ? (o.poin ?? 0) : o.kunci ? 5 : 0,
      })),
      correctLabel: keys[0]!.label,
      explanation: [q.pembahasan.trim(), ...explanationImages].filter(Boolean).join("\n\n"),
    });
  });
}

const out = {
  slug: "skillacademy-grand-tryout-skd-2026-12",
  title: "Skillacademy Grand Tryout SKD 2026-12",
  source: { name: "bimbel.casn (Skillacademy by Ruangguru)", url: "https://www.ruangguru.com/link?id=bimbelcasn" },
  durationMinutes: 100,
  counts: { ...counts, total: number },
  questions,
};

await Bun.write(path.join(DIR, "normalized.json"), JSON.stringify(out, null, 2) + "\n");
console.log(out.counts);
