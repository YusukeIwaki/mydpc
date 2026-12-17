import { afterEach, expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startPolicy } from "../src/policy";

let stop: (() => void) | undefined;
afterEach(() => { stop?.(); stop = undefined; });

async function fixture(body: string) {
  const dir = await mkdtemp(join(tmpdir(), "mydpc-policy-"));
  const policyFile = join(dir, "policy.json");
  await writeFile(policyFile, body);
  const started = startPolicy({ port: 0, policyFile });
  stop = () => started.server.stop(true);
  return { ...started, policyFile, url: started.server.url.origin };
}

test("認証された GET だけにポリシーを返し、書き換えが次の取得に反映される", async () => {
  const { code, policyFile, url } = await fixture('{"disableCamera":true,"passwordComplexity":"medium"}');
  expect((await fetch(`${url}/policy`)).status).toBe(401);
  expect((await fetch(`${url}/other`, { headers: { Authorization: `Bearer ${code}` } })).status).toBe(404);
  expect((await fetch(`${url}/policy`, { method: "POST", headers: { Authorization: `Bearer ${code}` } })).status).toBe(405);

  const auth = { headers: { Authorization: `Bearer ${code}` } };
  expect(await (await fetch(`${url}/policy`, auth)).json())
    .toEqual({ disableCamera: true, passwordComplexity: "medium" });

  // サーバーを再起動せず、ファイルを書き換えるだけで次の同期に反映される。
  await writeFile(policyFile, '{"disableCamera":false,"passwordComplexity":"high"}');
  expect(await (await fetch(`${url}/policy`, auth)).json())
    .toEqual({ disableCamera: false, passwordComplexity: "high" });
});

test("壊れたポリシーは 500 で配信しない", async () => {
  for (const body of ["{", '{"disableCamera":"yes","passwordComplexity":"medium"}',
    '{"disableCamera":true,"passwordComplexity":"strong"}',
    '{"disableCamera":true,"passwordComplexity":"medium","extra":1}',
    '{"disableCamera":true}']) {
    const { code, url } = await fixture(body);
    const res = await fetch(`${url}/policy`, { headers: { Authorization: `Bearer ${code}` } });
    expect(res.status, body).toBe(500);
    stop?.(); stop = undefined;
  }
});
