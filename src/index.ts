import { serve } from "bun";
import { readdirSync, existsSync } from "node:fs";
import path from "node:path";
import index from "./index.html";
import type { PackageSummary, TryoutPackage } from "./types/cbt";

const TO_DATA_DIR = path.resolve(process.cwd(), "to-data");

function encodeAssetPath(folder: string, relativePath: string): string {
  if (/^(https?:)?\/\//i.test(relativePath) || relativePath.startsWith("data:")) {
    return relativePath;
  }
  const cleanRel = relativePath.replace(/^\.?\//, "");
  const encodedParts = [folder, ...cleanRel.split("/")].map(encodeURIComponent);
  return `/to-data/${encodedParts.join("/")}`;
}

function rewriteMarkdownImages(text: string | undefined, folder: string): string | undefined {
  if (!text) return text;
  return text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt: string, rawPath: string) => {
    return `![${alt}](${encodeAssetPath(folder, rawPath.trim())})`;
  });
}

async function listPackages(): Promise<{ summaries: PackageSummary[]; folderBySlug: Map<string, string> }> {
  const summaries: PackageSummary[] = [];
  const folderBySlug = new Map<string, string>();

  if (!existsSync(TO_DATA_DIR)) {
    return { summaries, folderBySlug };
  }

  const entries = readdirSync(TO_DATA_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  for (const folder of entries) {
    const filePath = path.join(TO_DATA_DIR, folder, "normalized.json");
    if (!existsSync(filePath)) continue;
    const raw = (await Bun.file(filePath).json()) as TryoutPackage;
    folderBySlug.set(raw.slug, folder);
    summaries.push({
      slug: raw.slug,
      title: raw.title,
      durationMinutes: raw.durationMinutes,
      counts: raw.counts,
    });
  }

  return { summaries, folderBySlug };
}

async function loadPackageBySlug(slug: string): Promise<TryoutPackage | null> {
  const { folderBySlug } = await listPackages();
  const folder = folderBySlug.get(slug);
  if (!folder) return null;

  const filePath = path.join(TO_DATA_DIR, folder, "normalized.json");
  const pkg = (await Bun.file(filePath).json()) as TryoutPackage;

  return {
    ...pkg,
    questions: pkg.questions.map((q) => ({
      ...q,
      text: rewriteMarkdownImages(q.text, folder) ?? "",
      images: (q.images ?? []).map((img) => encodeAssetPath(folder, img)),
      explanation: rewriteMarkdownImages(q.explanation, folder),
      options: q.options.map((opt) => ({
        ...opt,
        text: rewriteMarkdownImages(opt.text, folder) ?? "",
        images: (opt.images ?? []).map((img) => encodeAssetPath(folder, img)),
      })),
    })),
  };
}

function serveToDataFile(pathname: string): Response | Promise<Response> {
  const rawRelative = pathname.slice("/to-data/".length);
  let decodedParts: string[];
  try {
    decodedParts = rawRelative.split("/").map(decodeURIComponent);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const resolved = path.resolve(TO_DATA_DIR, ...decodedParts);
  if (!resolved.startsWith(TO_DATA_DIR + path.sep)) {
    return new Response("Forbidden", { status: 403 });
  }

  const file = Bun.file(resolved);
  return file.exists().then((ok) => {
    if (!ok) return new Response("Not found", { status: 404 });
    return new Response(file, {
      headers: {
        "Cache-Control": "public, max-age=86400",
      },
    });
  });
}

const server = serve({
  routes: {
    "/api/packages": {
      async GET() {
        const { summaries } = await listPackages();
        return Response.json(summaries);
      },
    },

    "/api/packages/:slug": {
      async GET(req) {
        let slug: string;
        try {
          slug = decodeURIComponent(req.params.slug);
        } catch {
          return Response.json({ error: "Invalid slug" }, { status: 400 });
        }
        const pkg = await loadPackageBySlug(slug);
        if (!pkg) {
          return Response.json({ error: "Package not found" }, { status: 404 });
        }
        return Response.json(pkg);
      },
    },

    "/to-data/*": (req) => {
      const url = new URL(req.url);
      return serveToDataFile(url.pathname);
    },

    "/*": index,
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`CBT SKD CPNS running at ${server.url}`);
