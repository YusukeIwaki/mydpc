import { expect, test } from "bun:test";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { snapshot } from "../src/provisioning";
import { serveApk, serveLab } from "../src/http";

const sample = new Uint8Array([80, 75, 3, 4, 7, 8, 250]);
const build = snapshot(sample);
const origin = "https://lab.example.org";
const issue = (base: string) => serveLab(build, new Request("http://127.0.0.1:3131/api/qr", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ base }),
}));

test("QR の画素を読み直し、配信した APK の SHA-256 と比較する", async () => {
  const response = await issue(origin + "/");
  expect(response.status).toBe(200);
  const data = await response.json() as Awaited<ReturnType<typeof build.enrollment>>;
  const { width, height, data: pixels } = PNG.sync.read(Buffer.from(data.qr.split(",")[1]!, "base64"));
  const scan = jsQR(Uint8ClampedArray.from(pixels), width, height);
  expect(scan?.data).toBe(JSON.stringify(data.payload));
  const apk = serveApk(build, new Request(data.url));
  expect(apk.headers.get("Content-Type")).toBe("application/vnd.android.package-archive");
  const digest = await crypto.subtle.digest("SHA-256", await apk.arrayBuffer());
  expect(JSON.parse(scan!.data)).toEqual({
    "android.app.extra.PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME": "dev.mydpc/.AdminReceiver",
    "android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_DOWNLOAD_LOCATION": origin + "/mydpc.apk",
    "android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_CHECKSUM": Buffer.from(digest).toString("base64url"),
  });
});

test("ビルド成果物が更新されても配信内容は起動時のまま", async () => {
  const input = Uint8Array.from(sample);
  const before = snapshot(input);
  input[4] = 42;
  expect(before.info.checksum).not.toBe(snapshot(input).info.checksum);
  expect(await before.file.bytes()).toEqual(sample);
  expect(() => snapshot(new Uint8Array())).toThrow();
});

test("教材で参照する画面写真は教材ポートだけで配信する", async () => {
  const paths = ["/", "/index.html", "/chapter-1.html", "/chapter-2.html", "/chapter-3.html",
    "/chapter-4.html", "/verification/setup-wizard.html",
    "/roadmap.html", "/appendix-a.html", "/appendix-b.html", "/appendix-c.html"];
  const images: RegExpMatchArray[] = [];
  for (const path of paths) {
    const page = await serveLab(build, new Request(origin + path));
    expect(page.status, path).toBe(200);
    expect(page.headers.get("Content-Type")).toContain("text/html");
    expect(serveApk(build, new Request(origin + path)).status).toBe(404);
    images.push(...(await page.text()).matchAll(/<img\b[^>]*\bsrc="(images\/[^"]+)"/g));
  }
  expect(images.length).toBeGreaterThan(0);
  for (const [, image] of images) {
    const req = new Request(new URL(image!, origin).href);
    const res = await serveLab(build, req);
    expect(res.status, image).toBe(200);
    expect(res.headers.get("Content-Type"), image).toBe("image/png");
    expect(serveApk(build, req).status, image).toBe(404);
  }
});

test("配信ポートで取得できるのは APK だけ", () => {
  for (const path of ["/", "/lab", "/api/build", "/api/qr", "/../.env"]) {
    expect(serveApk(build, new Request(origin + path)).status).toBe(404);
  }
  const head = serveApk(build, new Request(origin + "/mydpc.apk", { method: "HEAD" }));
  expect(head.body).toBeNull();
  expect(head.headers.get("Content-Length")).toBe(String(sample.byteLength));
  expect(serveApk(build, new Request(origin + "/mydpc.apk", { method: "POST" })).status).toBe(405);
});

test("間違えやすい配信 URL を QR にしない", async () => {
  for (const base of ["", "http://foo.test", "https://127.0.0.1", "https://localhost:8080",
    "https://[::1]", "https://user:pass@lab.test", origin + "/mydpc.apk", origin + "?a=b", origin + "#qr"]) {
    expect((await issue(base)).status).toBe(400);
  }
});
