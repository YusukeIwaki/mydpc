// 付録 B の一時 AVD から、実習で使う経路だけを中継する。
const tls = { cert: Bun.file("server.pem"), key: Bun.file("server.key") };
const devicePath = /^\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/(policyStatus|apps|version)$/;
const relay = Bun.serve({
  hostname: "127.0.0.1", port: 0, tls,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const apk = path === "/mydpc.apk";
    const device = devicePath.exec(path);
    if (!apk && path !== "/policy" && !device) {
      return new Response(null, { status: 404 });
    }
    const { method } = request;
    const put = device && device[1] !== "apps" && method === "PUT";
    if (!put && method !== "GET") return new Response(null, { status: 405 });
    const headers = new Headers();
    if (!apk) headers.set("Authorization", request.headers.get("Authorization") ?? "");
    if (put) headers.set("Content-Type", "application/json");
    try {
      const response = await fetch(`http://127.0.0.1:${apk ? 3132 : 3135}${path}`, {
        method, headers, body: put ? request.body : undefined,
        redirect: "error", signal: AbortSignal.timeout(15000),
      });
      if (device?.[1] === "apps") response.headers.set("Cache-Control", "no-store");
      return response;
    } catch {
      return new Response(null, { status: 502 });
    }
  },
});
const origin = `https://10.0.2.2:${relay.port}`;
console.log("第 3 章の中継先", origin);
await Bun.write("ready", origin);
