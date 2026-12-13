import { createHash } from "node:crypto";
import QRCode from "qrcode";

export const component = "dev.mydpc/.AdminReceiver";
export const apkPath = "/mydpc.apk";

function downloadUrl(base: string) {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error("APK を配信する HTTPS の URL を入力してください。");
  }
  if (url.protocol !== "https:" || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash || url.href.length > 400) {
    throw new Error("https:// で始まる配信元だけを指定します。パス・認証情報・クエリは使えません。");
  }
  if (/^(localhost\.?|127\..*|0\.0\.0\.0|\[::1\])$/.test(url.hostname)) {
    throw new Error("端末の localhost は端末自身を指します。PC に届く HTTPS の URL を指定してください。");
  }
  return new URL(apkPath, url).href;
}

// 配信中に再ビルドされても、QR と配信バイト列は常に同じ起動時点のものにする。
export function snapshot(apk: Uint8Array) {
  if (apk.length < 4 || apk[0] !== 0x50 || apk[1] !== 0x4b || apk[2] !== 3 || apk[3] !== 4) {
    throw new Error("APK の先頭が ZIP 形式ではありません。ビルド結果を確認してください。");
  }
  const file = new Blob([Uint8Array.from(apk)], { type: "application/vnd.android.package-archive" });
  const digest = createHash("sha256").update(apk).digest();
  const checksum = digest.toString("base64url");
  const info = { component, size: file.size, sha256: digest.toString("hex"), checksum, apkPath };

  async function enrollment(base: string) {
    const url = downloadUrl(base);
    const payload = {
      "android.app.extra.PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME": component,
      "android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_DOWNLOAD_LOCATION": url,
      "android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_CHECKSUM": checksum,
    };
    const qr = await QRCode.toDataURL(JSON.stringify(payload), {
      errorCorrectionLevel: "M", margin: 4, scale: 10,
    });
    return { ...info, url, payload, qr };
  }
  return { file, info, enrollment };
}

export type Build = ReturnType<typeof snapshot>;
