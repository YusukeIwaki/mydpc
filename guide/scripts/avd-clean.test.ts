import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("clean.sh は MyDPC の一時環境だけを削除し、再実行できる", () => {
  const base = mkdtempSync(join(tmpdir(), "mydpc-clean-test-"));
  const lab = (id: string) => join(base, `mydpc-avd.${id}`);
  const clean = () => Bun.spawnSync(["bun", "run", "avd:clean"], {
    cwd: join(import.meta.dir, "../.."),
    env: { ...process.env, TMPDIR: base },
  });
  try {
    // 起動途中で終了した場合と、管理ファイル導入前の AVD。
    mkdirSync(lab("abcdefgh"));
    writeFileSync(join(lab("abcdefgh"), ".mydpc-run"), String(process.pid) + "\n");
    const old = lab("12345678");
    const name = "MyDPC_Google_16_12345678";
    mkdirSync(join(old, "avd", name + ".avd"), { recursive: true });
    writeFileSync(join(old, "avd", name + ".ini"), "");
    writeFileSync(join(old, "emu.log"), "");

    mkdirSync(lab("unmarked"));
    mkdirSync(join(base, "other"));
    writeFileSync(join(base, "other", ".mydpc-run"), "0\n");
    symlinkSync(join(base, "other"), lab("symlink1"));

    expect(clean().exitCode).toBe(0);
    expect(existsSync(lab("abcdefgh"))).toBe(false);
    expect(existsSync(old)).toBe(false);
    expect(clean().exitCode).toBe(0);
    expect(existsSync(lab("unmarked"))).toBe(true);
    expect(existsSync(join(lab("symlink1"), ".mydpc-run"))).toBe(true);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
