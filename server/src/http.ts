import { join } from "node:path";
import { pages, renderPage } from "./build-docs";
import { apkPath, type Build } from "./provisioning";

const root = join(import.meta.dir, "../..");
const assets: Record<string, string> = {
  "/verification/setup-wizard.html": "docs/verification/setup-wizard.html",
  "/style.css": "docs/style.css",
  "/guide.js": "docs/guide.js",
  "/images/avdstart.png": "docs/images/avdstart.png",
  "/images/avdwifi.png": "docs/images/avdwifi.png",
  "/images/avdconsent.png": "docs/images/avdconsent.png",
  "/images/admin.png": "docs/images/admin.png",
  "/images/console.png": "docs/images/console.png",
  "/images/server.png": "docs/images/server.png",
  "/images/policy.png": "docs/images/policy.png",
  "/images/device.png": "docs/images/device.png",
  "/images/owner.png": "docs/images/owner.png",
  "/images/landing.png": "docs/images/landing.png",
  "/images/wifi.png": "docs/images/wifi.png",
  "/images/privacy.png": "docs/images/privacy.png",
  "/images/welcome.png": "docs/images/welcome.png",
  "/images/consent.png": "docs/images/consent.png",
  "/images/denied.png": "docs/images/denied.png",
  "/images/googlewelcome.png": "docs/images/googlewelcome.png",
  "/images/googleretry.png": "docs/images/googleretry.png",
  "/images/googleservices.png": "docs/images/googleservices.png",
  "/lab": "server/public/lab.html",
  "/lab.js": "server/public/lab.js",
  "/lab.css": "server/public/lab.css",
};
const noCache = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export function serveApk(build: Build, req: Request) {
  if (new URL(req.url).pathname !== apkPath) return new Response("Not found", { status: 404 });
  if (!["GET", "HEAD"].includes(req.method)) {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  return new Response(req.method === "HEAD" ? null : build.file, {
    headers: {
      ...noCache,
      "Content-Type": build.file.type,
      "Content-Length": String(build.file.size),
      "Content-Disposition": 'attachment; filename="mydpc.apk"',
      // ローカルの教材画面から、HTTPS で取得した APK の実バイト列を検算する。
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export async function serveLab(build: Build, req: Request, initialBase = "") {
  const path = new URL(req.url).pathname;
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers: noCache });
  if (req.method === "GET" && path === "/api/build") return json({ ...build.info, initialBase });
  if (req.method === "POST" && path === "/api/qr") {
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json") {
      return json({ error: "JSON を送信してください。" }, 415);
    }
    try {
      const { base } = await req.json() as { base: unknown };
      if (typeof base !== "string") throw new Error("配信元の URL が必要です。");
      return json(await build.enrollment(base.trim()));
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "QR の生成に失敗しました。" }, 400);
    }
  }
  if (req.method === "GET" && (path === "/" || path.endsWith(".html"))) {
    const file = path === "/" ? "index.html" : path.slice(1);
    const page = pages.find(page => page.file === file);
    if (page) return new Response(await renderPage(page), {
      headers: { ...noCache, "Content-Type": "text/html; charset=utf-8" },
    });
  }
  if (req.method === "GET" && Object.hasOwn(assets, path)) {
    const file = Bun.file(join(root, assets[path]!));
    if (await file.exists()) return new Response(file, { headers: noCache });
  }
  return new Response("Not found", { status: 404 });
}
