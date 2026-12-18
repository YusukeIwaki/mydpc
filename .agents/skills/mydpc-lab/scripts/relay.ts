// 付録 B の一時 AVD から、学習者が動かしている 2 つの HTTP サーバーへ中継する。
const tls = { cert: Bun.file("server.pem"), key: Bun.file("server.key") };
const relay = Bun.serve({
  hostname: "127.0.0.1", port: 0, tls,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path !== "/mydpc.apk" && path !== "/policy") return new Response(null, { status: 404 });
    if (request.method !== "GET") return new Response(null, { status: 405 });
    const policy = path === "/policy";
    try {
      return await fetch(`http://127.0.0.1:${policy ? 3135 : 3132}${path}`, {
        headers: policy ? { Authorization: request.headers.get("Authorization") ?? "" } : {},
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return new Response(null, { status: 502 });
    }
  },
});
const origin = `https://10.0.2.2:${relay.port}`;
console.log("第 3 章の中継先", origin);
await Bun.write("ready", origin);
