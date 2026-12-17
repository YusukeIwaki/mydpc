import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import type { TLSOptions } from "bun";

// 第 3 章のポリシー配信。server/policy.json をリクエストごとに読み直すので、
// ファイルを書き換えて端末で再同期するだけで新しいポリシーが届く（再起動不要）。
export type SecurityPolicy = {
  disableCamera: boolean;
  passwordComplexity: "none" | "low" | "medium" | "high";
};
type PolicyOptions = {
  port?: number;
  tls?: TLSOptions;
  policyFile?: string;
};

const complexities = ["none", "low", "medium", "high"] as const;
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function parsePolicy(value: unknown): SecurityPolicy {
  if (!object(value)) throw new Error("ポリシーは JSON オブジェクトでなければなりません。");
  const keys = Object.keys(value).sort();
  if (keys.join(",") !== "disableCamera,passwordComplexity") {
    throw new Error("ポリシーの項目は disableCamera と passwordComplexity の 2 つだけです。");
  }
  if (typeof value.disableCamera !== "boolean") {
    throw new Error("disableCamera は true か false でなければなりません。");
  }
  if (!complexities.includes(value.passwordComplexity as typeof complexities[number])) {
    throw new Error("passwordComplexity は none / low / medium / high のいずれかでなければなりません。");
  }
  return {
    disableCamera: value.disableCamera,
    passwordComplexity: value.passwordComplexity as SecurityPolicy["passwordComplexity"],
  };
}

const json = (body: unknown, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export function startPolicy({
  port = 3135,
  tls,
  policyFile = resolve(import.meta.dir, "../policy.json"),
}: PolicyOptions = {}) {
  const code = randomBytes(10).toString("hex");
  const server = Bun.serve({
    hostname: "127.0.0.1", port, tls,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      if (path !== "/policy") return json({ error: "Not found" }, 404);
      if (req.method !== "GET") return json({ error: "Method not allowed" }, 405, { Allow: "GET" });
      if (req.headers.get("authorization") !== `Bearer ${code}`) {
        return json({ error: "Unauthorized" }, 401);
      }
      try {
        const text = await Bun.file(policyFile).text();
        return json(parsePolicy(JSON.parse(text)));
      } catch (error) {
        // 壊れたポリシーは配信しない。端末は前回適用した設定を保つ。
        return json({ error: error instanceof Error ? error.message : "Invalid policy" }, 500);
      }
    },
  });
  return { server, code, policyFile };
}

export function printPolicy(policy: ReturnType<typeof startPolicy>, avdCa?: string) {
  const { server, code, policyFile } = policy;
  const host = avdCa ? `https://10.0.2.2:${server.port}` : "https://<端末用の HTTPS 配信元>";
  // AVD の証明書は 10.0.2.2 用。PC でもこの名前で検証し、接続先だけをループバックにする。
  const target = avdCa
    ? `--cacert '${avdCa.replaceAll("'", "'\\''")}' --connect-to 10.0.2.2::127.0.0.1: ${host}/policy`
    : `${server.url}policy`;
  console.log(`ポリシー配信（検証用・この出力を共有しないでください）
ポリシー   ${policyFile}（書き換えて端末で再同期すると反映されます）
PC 側      ${server.url}
MyDPC に入力  ${host}#${code}
PC確認     curl -sS --noproxy '*' -H "Authorization: Bearer ${code}" ${target}`);
}

if (import.meta.main) printPolicy(startPolicy());
