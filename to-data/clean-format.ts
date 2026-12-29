// Merapikan format teks di semua to-data/*/normalized.json (idempotent).
// Jalankan: bun to-data/clean-format.ts   (dari folder `to`)
// Hanya format; isi soal/kunci/poin tidak diubah.
import { readdirSync, existsSync } from "node:fs";
import path from "node:path";

interface Option { label: string; text: string; images: string[]; point: number }
interface Question {
  number: number;
  subtest: "TWK" | "TIU" | "TKP";
  text: string;
  options: Option[];
  explanation?: string;
}
interface Pkg { slug: string; questions: Question[] }

const SUP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};
const SIMPLE = /^[\w√.,]+$/;

function tabsToTables(text: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    if (!lines[i]!.includes("\t")) {
      out.push(lines[i]!);
      i += 1;
      continue;
    }
    const rows: string[][] = [];
    while (i < lines.length && lines[i]!.includes("\t")) {
      rows.push(lines[i]!.split("\t").map((c) => c.trim()));
      i += 1;
    }
    if (rows.length < 2) {
      out.push(rows[0]!.join(" "));
      continue;
    }
    const cols = Math.max(...rows.map((r) => r.length));
    const fmt = (r: string[]) => `| ${Array.from({ length: cols }, (_, c) => r[c] ?? "").join(" | ")} |`;
    if (out.length && out[out.length - 1]!.trim()) out.push("");
    out.push(fmt(rows[0]!), `| ${Array(cols).fill("---").join(" | ")} |`, ...rows.slice(1).map(fmt));
    if (i < lines.length && lines[i]!.trim()) out.push("");
  }
  return out.join("\n");
}

function cleanMath(s: string): string {
  return s
    // $...$ (pembungkus LaTeX sisa scraping)
    .replace(/\$([^$\n]*)\$/g, "$1")
    // ^(2) / ^2 -> superskrip
    .replace(/\^\(?(\d{1,2})\)?/g, (_m, d: string) => [...d].map((c) => SUP[c]).join(""))
    // √(3) -> √3
    .replace(/√\(([\w.,]+)\)/g, "√$1")
    // (1)/(n) -> 1/n
    .replace(/\(([^()]+)\)\/\(([^()]+)\)/g, (m, a: string, b: string) =>
      SIMPLE.test(a) && SIMPLE.test(b) ? `${a}/${b}` : m)
    // spasi di sekitar operator
    .replace(/(?<=[\w)²³])\s*([×÷])\s*(?=[\w(√-])/g, " $1 ")
    .replace(/(?<=[A-Za-z0-9)²³])\s*\+\s*(?=[A-Za-z0-9(√])/g, " + ")
    .replace(/(?<=[A-Za-z0-9)²³])\s*=\s*(?=[A-Za-z0-9(√-])/g, " = ")
    .replace(/(?<=[A-Za-z0-9)²³])([<>])(?=[A-Za-z0-9(-])/g, " $1 ")
    .replace(/\s*⇒\s*/g, " ⇒ ")
    .replace(/(?<=[\d)²³])-(?=[\d(√A-Za-z])/g, " - ")
    // ribuan: 362880 -> 362.880
    .replace(/(?<![\d.,])\d{5,}(?![\d.,])/g, (n) => n.replace(/\B(?=(\d{3})+$)/g, "."));
}

function cleanText(raw: string, q: Question, isOption = false): string {
  let s = raw
    .replace(/\r/g, "")
    .replace(/[\u200b\u200e\u200f\ufeff]/g, "")
    .replace(/\xa0/g, " ");
  s = tabsToTables(s);
  if (q.subtest === "TIU") {
    // jangan sentuh path gambar markdown
    s = s.split(/(!\[[^\]]*\]\([^)]*\))/).map((part, i) => (i % 2 ? part : cleanMath(part))).join("");
  }
  s = s
    .split("\n")
    .map((l) => l.replace(/[ \t]{2,}/g, " ").replace(/(?<=\S) +(?=[,;?])/g, "").replace(/(?<=\w) +\.(?!\.)/g, ".").trimEnd().replace(/^ +/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!isOption) s = s.replace(/^Pilihan ([A-E])\b(?!\*)/gm, "**Pilihan $1**");
  return s;
}

// Soal pernyataan berlabel "1), 2), 3)" tapi baris pernyataannya tidak bernomor -> beri nomor.
function numberStatements(q: Question): string {
  const nums = q.options.map((o) => [...o.text.matchAll(/(\d)\)/g)].map((m) => Number(m[1])));
  if (!nums.every((n) => n.length >= 2)) return q.text;
  const n = Math.max(...nums.flat());
  const lines = q.text.split("\n");
  if (lines.length !== n + 2) return q.text;
  if (lines.slice(1, -1).some((l) => /^\d+[.)]\s/.test(l))) return q.text;
  return [lines[0]!, ...lines.slice(1, -1).map((l, i) => `${i + 1}. ${l}`), lines[lines.length - 1]!].join("\n");
}

const root = import.meta.dir;
for (const dir of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const file = path.join(root, dir.name, "normalized.json");
  if (!existsSync(file)) continue;
  const pkg = (await Bun.file(file).json()) as Pkg;
  let changed = 0;
  let numbered = 0;

  for (const q of pkg.questions) {
    const before = JSON.stringify(q);
    q.text = cleanText(q.text, q);
    const withNumbers = numberStatements(q);
    if (withNumbers !== q.text) numbered += 1;
    q.text = withNumbers;
    for (const o of q.options) o.text = cleanText(o.text, q, true);
    if (q.explanation) q.explanation = cleanText(q.explanation, q);
    if (JSON.stringify(q) !== before) changed += 1;
  }

  await Bun.write(file, JSON.stringify(pkg, null, 2) + "\n");
  console.log(`${dir.name}: ${changed}/${pkg.questions.length} soal dirapikan, ${numbered} soal diberi nomor pernyataan`);
}
