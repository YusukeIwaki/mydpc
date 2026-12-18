import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { skillArchive } from "./build-docs";

test("配布する実習スキルを展開すると、手元の教材と同じ内容になる", async () => {
  const files = await new Bun.Archive(await skillArchive()).files();
  const root = resolve(import.meta.dir, "../../.agents/skills/mydpc-lab");
  const names = await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: root, onlyFiles: true }));
  expect(names).toContain("SKILL.md");
  expect([...files.keys()].sort()).toEqual(names.map(name => "mydpc-lab/" + name).sort());
  for (const name of names) {
    const bytes = await files.get("mydpc-lab/" + name)!.bytes();
    expect(bytes.length).toBeGreaterThan(0);
    expect(bytes).toEqual(await Bun.file(resolve(root, name)).bytes());
  }
});

test("実習用の起動コマンドを教材ルートでも使える", async () => {
  const root = resolve(import.meta.dir, "../..");
  const { scripts } = await Bun.file(resolve(root, "package.json")).json();
  const skill = await Bun.file(resolve(root, ".agents/skills/mydpc-lab/scripts/package.json")).json();
  for (const name of ["avd", "avd:clean"]) {
    expect(skill.scripts[name]).toBe(scripts[name]);
    const [, path] = scripts[name].split(" ");
    expect(await Bun.file(resolve(root, path)).exists()).toBe(true);
  }
});
