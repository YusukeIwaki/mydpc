import { resolve } from "node:path";
import { create } from "tar";

// 公開するファイルを限定し、ローカルで作った鍵やログをアーカイブに含めない。
export async function skillArchive() {
  const files = [
    "SKILL.md", "agents/openai.yaml", "scripts/package.json", "scripts/relay.ts",
    "scripts/run.sh", "scripts/clean.sh", "scripts/mindthegapps.sh", "scripts/SyncSetupState.java",
    "scripts/overlay/AndroidManifest.xml", "scripts/overlay/res/values/arrays.xml",
  ];
  const archive = create({
    cwd: resolve(".agents/skills"),
    gzip: true, portable: true, noMtime: true,
  }, files.map(file => "mydpc-lab/" + file));
  const chunks: Buffer[] = [];
  for await (const chunk of archive) chunks.push(chunk);
  return Buffer.concat(chunks);
}
