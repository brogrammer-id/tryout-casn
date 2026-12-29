import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PackageSummary, TryoutPackage } from "../types/cbt";

export const TO_DATA_DIR = path.resolve(process.cwd(), "to-data");

export function toSafeKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "-");
}

function toAssetUrl(safeFolder: string, relativePath: string): string {
  if (/^(https?:)?\/\//i.test(relativePath) || relativePath.startsWith("data:")) {
    return relativePath;
  }
  const cleanRel = relativePath.replace(/^\.?\//, "");
  return `/data/images/${safeFolder}/${cleanRel}`;
}

function rewriteMarkdownImages(
  text: string | undefined,
  safeFolder: string,
  collect?: (relPath: string) => void,
): string | undefined {
  if (!text) return text;
  return text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt: string, rawPath: string) => {
    const trimmed = rawPath.trim();
    if (!/^(https?:)?\/\//i.test(trimmed) && !trimmed.startsWith("data:")) {
      collect?.(trimmed.replace(/^\.?\//, ""));
    }
    return `![${alt}](${toAssetUrl(safeFolder, trimmed)})`;
  });
}

export interface LoadedPackageEntry {
  folder: string;
  safeKey: string;
  summary: PackageSummary;
  pkg: TryoutPackage;
  referencedImages: string[];
}

export async function loadAllNormalizedPackages(): Promise<LoadedPackageEntry[]> {
  if (!existsSync(TO_DATA_DIR)) return [];

  const entries = readdirSync(TO_DATA_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  const results: LoadedPackageEntry[] = [];

  for (const folder of entries) {
    const filePath = path.join(TO_DATA_DIR, folder, "normalized.json");
    if (!existsSync(filePath)) continue;

    const raw = (await Bun.file(filePath).json()) as TryoutPackage;
    const safeKey = toSafeKey(raw.slug);
    const imgSet = new Set<string>();

    const collect = (relPath: string) => {
      imgSet.add(relPath);
    };

    const pkg: TryoutPackage = {
      ...raw,
      questions: raw.questions.map((q) => ({
        ...q,
        text: rewriteMarkdownImages(q.text, safeKey, collect) ?? "",
        images: (q.images ?? []).map((img) => {
          collect(img.replace(/^\.?\//, ""));
          return toAssetUrl(safeKey, img);
        }),
        explanation: rewriteMarkdownImages(q.explanation, safeKey, collect),
        options: q.options.map((opt) => ({
          ...opt,
          text: rewriteMarkdownImages(opt.text, safeKey, collect) ?? "",
          images: (opt.images ?? []).map((img) => {
            collect(img.replace(/^\.?\//, ""));
            return toAssetUrl(safeKey, img);
          }),
        })),
      })),
    };

    const summary: PackageSummary = {
      slug: raw.slug,
      dataKey: safeKey,
      title: raw.title,
      source: raw.source,
      durationMinutes: raw.durationMinutes,
      counts: raw.counts,
    };

    results.push({
      folder,
      safeKey,
      summary,
      pkg,
      referencedImages: [...imgSet],
    });
  }

  return results;
}

export async function exportStaticDataToDist(distDir: string): Promise<void> {
  const packages = await loadAllNormalizedPackages();
  const dataDir = path.join(distDir, "data");
  const pkgDir = path.join(dataDir, "packages");
  const imgRoot = path.join(dataDir, "images");

  mkdirSync(pkgDir, { recursive: true });
  mkdirSync(imgRoot, { recursive: true });

  const summaries = packages.map((p) => p.summary);
  writeFileSync(path.join(dataDir, "packages.json"), JSON.stringify(summaries), "utf8");

  let copiedImages = 0;
  for (const entry of packages) {
    writeFileSync(path.join(pkgDir, `${entry.safeKey}.json`), JSON.stringify(entry.pkg), "utf8");

    for (const relImg of entry.referencedImages) {
      const src = path.resolve(TO_DATA_DIR, entry.folder, relImg);
      if (!src.startsWith(TO_DATA_DIR + path.sep) || !existsSync(src)) continue;
      const dest = path.resolve(imgRoot, entry.safeKey, relImg);
      mkdirSync(path.dirname(dest), { recursive: true });
      copyFileSync(src, dest);
      copiedImages += 1;
    }
  }

  const headersContent = `/data/images/*
  Cache-Control: public, max-age=31536000, immutable

/data/packages/*
  Cache-Control: public, max-age=300
`;
  writeFileSync(path.join(distDir, "_headers"), headersContent, "utf8");

  console.log(
    ` Exported ${packages.length} packages and ${copiedImages} images to dist/data/`,
  );
}
