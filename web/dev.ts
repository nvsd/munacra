import { readdirSync, statSync, watch } from "fs";
import { join, resolve } from "path";

const WEB_DIR = import.meta.dir;
const ASSETS_DIR = resolve(WEB_DIR, "..", "assets");
const PORT = Number(process.env.PORT ?? 3000);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

const clients = new Set<ReadableStreamDefaultController<Uint8Array>>();
const encoder = new TextEncoder();

let reloadTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleReload() {
  if (reloadTimer) clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    const payload = encoder.encode("data: reload\n\n");
    for (const ctrl of clients) {
      try {
        ctrl.enqueue(payload);
      } catch {
        clients.delete(ctrl);
      }
    }
  }, 80);
}

watch(WEB_DIR, { recursive: true }, scheduleReload);
watch(ASSETS_DIR, { recursive: true }, scheduleReload);

function listAssets(dir: string, prefix = ""): Array<{ path: string; category: string; name: string; bytes: number }> {
  const out: Array<{ path: string; category: string; name: string; bytes: number }> = [];
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith(".")) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...listAssets(full, prefix ? `${prefix}/${entry}` : entry));
    } else if (/\.(png|jpg|jpeg|webp)$/i.test(entry)) {
      out.push({
        path: `/assets/${prefix ? `${prefix}/` : ""}${entry}`,
        category: prefix || "root",
        name: entry,
        bytes: st.size,
      });
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

const server = Bun.serve({
  port: PORT,
  idleTimeout: 0,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/__assets") {
      return Response.json(listAssets(ASSETS_DIR), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (url.pathname === "/__reload") {
      let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controllerRef = controller;
          clients.add(controller);
          controller.enqueue(encoder.encode(": connected\n\n"));
        },
        cancel() {
          if (controllerRef) clients.delete(controllerRef);
        },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    const isAsset = url.pathname.startsWith("/assets/");
    const filePath = isAsset
      ? join(ASSETS_DIR, url.pathname.slice("/assets/".length))
      : join(WEB_DIR, url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, ""));
    const ext = filePath.slice(filePath.lastIndexOf("."));

    return new Response(Bun.file(filePath), {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "no-store",
      },
    });
  },
});

console.log(`munacra dev server listening on http://localhost:${server.port} (auto-reload ON)`);
