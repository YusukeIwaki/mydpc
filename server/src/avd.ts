// 「bun run avd」専用。通常の教材サーバーとポートも証明書も共有しない。
import QRCode from "qrcode";
import { join } from "node:path";
import { serveApk } from "./http";
import { snapshot } from "./provisioning";

const dir = process.env.MYDPC_LAB_DIR;
if (!dir) throw new Error("bun run avd から実行してください。");
const file = (name: string) => join(dir, name);
const apk = Bun.file(join(import.meta.dir, "../../android/app/build/outputs/apk/debug/app-debug.apk"));
const build = snapshot(await apk.bytes());
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  tls: { cert: Bun.file(file("server.pem")), key: Bun.file(file("server.key")) },
  fetch(req) {
    const response = serveApk(build, req);
    if (response.ok) console.log(new Date().toISOString(), req.method, "/mydpc.apk", response.status);
    return response;
  },
});
const info = await build.enrollment(`https://10.0.2.2:${server.port}`);
// Pixel 6 プロファイルの仮想カメラで全体を読めるよう、余白を含めて 1 モジュールを 4 px にする。
await Bun.write(file("qr.png"), await QRCode.toBuffer(JSON.stringify(info.payload), {
  errorCorrectionLevel: "M", margin: 4, scale: 4,
}));
console.log(info.url, info.sha256);
await Bun.write(file("params"), `${server.port} ${info.checksum}\n`);
