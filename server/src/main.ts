import { resolve } from "node:path";
import { snapshot } from "./provisioning";
import { serveLab, serveApk } from "./http";

// 公開済みの QR を引き続き使う場合は、その QR と対応する APK を指定できる。
const file = Bun.file(process.env.MYDPC_APK_PATH ||
  resolve(import.meta.dir, "../../android/app/build/outputs/apk/debug/app-debug.apk"));
if (!(await file.exists())) {
  console.error("APK がありません。android/ で ./gradlew :app:assembleDebug を実行してください。");
  process.exit(1);
}
const build = snapshot(await file.bytes());
const hostname = "127.0.0.1";
const dist = Bun.serve({
  hostname, port: 3132,
  fetch(req) {
    const res = serveApk(build, req);
    if (res.ok) console.log(new Date().toISOString(), req.method, build.info.apkPath, res.status);
    return res;
  },
});
const lab = Bun.serve({
  hostname, port: 3131, maxRequestBodySize: 4096,
  fetch: req => serveLab(build, req, process.env.PUBLIC_BASE_URL ?? ""),
});
console.log(`教材      ${lab.url}
QR 作成   ${lab.url}lab
APK 配信  ${dist.url}mydpc.apk  ← HTTPS 中継の接続先は 3132 のみ
SHA-256   ${build.info.sha256}
再ビルド後は Bun を再起動し、QR を作り直してください。`);
