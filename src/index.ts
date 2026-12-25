import { serve } from "bun";
import path from "node:path";
import index from "./index.html";
import { loadAllNormalizedPackages, TO_DATA_DIR } from "./lib/data-loader";

function serveDataImage(pathname: string, folderBySafeKey: Map<string, string>): Response | Promise<Response> {
  const rel = pathname.slice("/data/images/".length);
  const parts = rel.split("/").filter(Boolean);
  const safeKey = parts[0];
  const rest = parts.slice(1);
  if (!safeKey || rest.length === 0) {
    return new Response("Not found", { status: 404 });
  }

  const folder = folderBySafeKey.get(safeKey);
  if (!folder) {
    return new Response("Not found", { status: 404 });
  }

  const decodedRest = rest.map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });

  const resolved = path.resolve(TO_DATA_DIR, folder, ...decodedRest);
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
    "/data/packages.json": {
      async GET() {
        const loaded = await loadAllNormalizedPackages();
        return Response.json(loaded.map((p) => p.summary));
      },
    },

    "/data/packages/:file": {
      async GET(req) {
        const rawFile = req.params.file;
        const safeKey = rawFile.endsWith(".json") ? rawFile.slice(0, -5) : rawFile;
        const loaded = await loadAllNormalizedPackages();
        const found = loaded.find((p) => p.safeKey === safeKey);
        if (!found) {
          return Response.json({ error: "Package not found" }, { status: 404 });
        }
        return Response.json(found.pkg);
      },
    },

    "/data/images/*": async (req) => {
      const url = new URL(req.url);
      const loaded = await loadAllNormalizedPackages();
      const folderBySafeKey = new Map(loaded.map((p) => [p.safeKey, p.folder]));
      return serveDataImage(url.pathname, folderBySafeKey);
    },

    "/*": index,
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`CBT SKD CPNS running at ${server.url}`);
