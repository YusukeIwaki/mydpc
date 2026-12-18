import { resolve } from "node:path";
import { pages, renderPage, skillArchive, staticAssets } from "./build-docs";

const docs = resolve(import.meta.dir, "../../docs");
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 3131,
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const path = new URL(request.url).pathname.slice(1) || "index.html";
    const headers = { "Cache-Control": "no-store" };
    const page = pages.find(page => page.file === path);
    if (page) {
      return new Response(await renderPage(page), {
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
      });
    }
    if (path === "mydpc-lab.tar.gz") {
      return new Response(await skillArchive(), {
        headers: { ...headers, "Content-Type": "application/gzip" },
      });
    }
    if (staticAssets.some(asset => path === asset || path.startsWith(asset + "/"))) {
      const file = Bun.file(resolve(docs, path));
      if (await file.exists()) return new Response(file, { headers });
    }
    return new Response("Not found", { status: 404 });
  },
});
console.log(`MyDPC 教材  ${server.url}  （Ctrl+C で停止）`);
