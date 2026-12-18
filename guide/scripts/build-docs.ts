import { cp, rm } from "node:fs/promises";
import { resolve } from "node:path";

// 教材の静的ビルド。guide/layout.html に guide/pages/ の本文断片をはめ込み、
// 章ごとのページを docs/dist/site/ に書き出す。目次・前後リンク・ページ間アンカーはここで生成する。
// 章を増やすときは、断片ファイルの追加と pages / anchorPage / toc への 1 行追加で済む。
const root = resolve(import.meta.dir, "../..");
const read = (name: string) => Bun.file(resolve(root, name)).text();

type Page = { file: string; title: string; description: string; nav: string };
export const pages: Page[] = [
  { file: "index.html", nav: "この教材の読み方",
    title: "自作 DPC で学ぶ Android MDM 入門 ｜ MyDPC",
    description: "自作の管理アプリ MyDPC を Android 端末に登録し、端末でポリシーを同期してカメラの禁止と解除を試す入門教材です。" },
  { file: "chapter-1.html", nav: "第1章 仕組みの全体像",
    title: "第1章 仕組みの全体像 ｜ MyDPC",
    description: "DPC が端末全体の設定を変えられる理由、Device Owner と Profile Owner の違い、端末が管理下に入ってから外れるまでの全体像を読む章です。" },
  { file: "chapter-2.html", nav: "第2章 Device Owner としてエンロール",
    title: "第2章 Device Owner としてエンロールする ｜ MyDPC",
    description: "プロビジョニングの流れを確かめ、実機または仮想端末で QR から MyDPC を登録して実装を読みます。開発用の ADB での登録と、サーバーで登録を確かめる発展例も扱います。" },
  { file: "chapter-3.html", nav: "第3章 ポリシーを同期する",
    title: "第3章 セキュリティポリシーを同期して適用する ｜ MyDPC",
    description: "PC で設定を保存し、端末でポリシーを同期してカメラの禁止と画面ロックの要件を適用します。再同期で制限を解除するまでを試します。" },
  { file: "chapter-4.html", nav: "第4章 端末の状態を更新する",
    title: "第4章 端末ごとのポリシーステータスを更新する ｜ MyDPC",
    description: "同期時のエラーを整理し、端末ごとのポリシーステータスを更新する API を設計する章の構成案です。" },
  { file: "roadmap.html", nav: "今後の章",
    title: "今後の章 ｜ MyDPC",
    description: "第 5 章以降で足していく機能の計画。アプリのインストール、利用制限、初期化などを 1 機能 1 章で扱います。" },
  { file: "appendix-a.html", nav: "付録A うまくいかないとき",
    title: "付録A うまくいかないとき ｜ MyDPC",
    description: "QR の読み取りから登録確認までの各段階で止まったときの確認箇所です。" },
  { file: "appendix-b.html", nav: "付録B エミュレーターで試す",
    title: "付録B Android 16 のエミュレーターで試す ｜ MyDPC",
    description: "実機がない場合に、Google Setup Wizard 入りの一時 AVD で第 2 章と同じ登録の流れを試す方法です。" },
  { file: "appendix-c.html", nav: "付録C AOSP の読みどころ",
    title: "付録C AOSP の読みどころ ｜ MyDPC",
    description: "ManagedProvisioning と DevicePolicyManagerService の公開ソースで、登録の各段階に対応するクラスへの案内です。" },
];

// アンカーがどのページにあるか。断片内の href="#..." はここからページ付きに書き換える。
const anchorPage: Record<string, string> = {};
for (const [page, anchors] of Object.entries({
  "index.html": ["intro"],
  "chapter-1.html": ["flow", "roles", "why-owner", "owners", "lifecycle", "custom-dpc", "ch1-review"],
  "chapter-2.html": ["ch2", "sequence", "payload", "admin-extras", "setup", "phone", "verify", "pixel17",
    "code", "admin-receiver", "device-admin-xml", "mode", "compliance", "adb-owner",
    "enrollment-decisions", "mode-server", "device-ids", "compliance-server",
    "decisions", "network-during-setup", "rejected", "google-setup-12",
    "enrollment-security", "ch2-review"],
  "chapter-3.html": ["policy", "usecase", "sync-demo", "policy-server", "policy-sync", "policy-flip", "policy-reset", "policy-note", "policy-errors"],
  "chapter-4.html": ["reporting", "status-fields", "report-errors", "report-demo", "status-payload", "report-api", "report-device", "report-retry"],
  "roadmap.html": ["roadmap"],
  "appendix-a.html": ["debug", "cleanup"],
  "appendix-b.html": ["avd"],
  "appendix-c.html": ["sources"],
})) for (const anchor of anchors) anchorPage[anchor] = page;

type TocEntry =
  | { part: string }
  | { label: string; num: string; page: string; anchor: string; sub?: boolean };
const toc: TocEntry[] = [
  { label: "この教材の読み方", num: "·", page: "index.html", anchor: "intro" },
  { part: "本文" },
  { label: "仕組みの全体像", num: "1", page: "chapter-1.html", anchor: "flow" },
  { label: "誰がルールを決め、誰が適用するか", num: "1.1", page: "chapter-1.html", anchor: "roles", sub: true },
  { label: "通常のアプリにはできない理由", num: "1.2", page: "chapter-1.html", anchor: "why-owner", sub: true },
  { label: "管理を任されたアプリの種類", num: "1.3", page: "chapter-1.html", anchor: "owners", sub: true },
  { label: "管理される端末の一生", num: "1.4", page: "chapter-1.html", anchor: "lifecycle", sub: true },
  { label: "Device Owner としてエンロール", num: "2", page: "chapter-2.html", anchor: "ch2" },
  { label: "プロビジョニングの流れ", num: "2.1", page: "chapter-2.html", anchor: "sequence", sub: true },
  { label: "QR コードの中身", num: "2.2", page: "chapter-2.html", anchor: "payload", sub: true },
  { label: "DPC と配信サーバーを作る", num: "2.3", page: "chapter-2.html", anchor: "setup", sub: true },
  { label: "端末での操作", num: "2.4", page: "chapter-2.html", anchor: "phone", sub: true },
  { label: "登録の確認", num: "2.5", page: "chapter-2.html", anchor: "verify", sub: true },
  { label: "DPC の実装を読む", num: "2.6", page: "chapter-2.html", anchor: "code", sub: true },
  { label: "ADB で登録する（開発用）", num: "2.7", page: "chapter-2.html", anchor: "adb-owner", sub: true },
  { label: "発展：サーバーで登録を確かめる", num: "2.8", page: "chapter-2.html", anchor: "enrollment-decisions", sub: true },
  { label: "ポリシーを同期して適用する", num: "3", page: "chapter-3.html", anchor: "policy" },
  { label: "同期の仕組み", num: "3.1", page: "chapter-3.html", anchor: "usecase", sub: true },
  { label: "PC で配信する", num: "3.2", page: "chapter-3.html", anchor: "policy-server", sub: true },
  { label: "端末で同期する", num: "3.3", page: "chapter-3.html", anchor: "policy-sync", sub: true },
  { label: "変更と再同期", num: "3.4", page: "chapter-3.html", anchor: "policy-flip", sub: true },
  { label: "制限を解除する", num: "3.5", page: "chapter-3.html", anchor: "policy-reset", sub: true },
  { label: "実装とエラー", num: "3.6", page: "chapter-3.html", anchor: "policy-note", sub: true },
  { label: "ポリシーステータスの更新（案）", num: "4", page: "chapter-4.html", anchor: "reporting" },
  { label: "端末から伝える情報", num: "4.1", page: "chapter-4.html", anchor: "status-fields", sub: true },
  { label: "エラーの種類", num: "4.2", page: "chapter-4.html", anchor: "report-errors", sub: true },
  { label: "ステータスの JSON", num: "4.3", page: "chapter-4.html", anchor: "status-payload", sub: true },
  { label: "更新 API を作る", num: "4.4", page: "chapter-4.html", anchor: "report-api", sub: true },
  { label: "端末から更新する", num: "4.5", page: "chapter-4.html", anchor: "report-device", sub: true },
  { label: "今後の章", num: "·", page: "roadmap.html", anchor: "roadmap" },
  { part: "付録" },
  { label: "うまくいかないとき", num: "A", page: "appendix-a.html", anchor: "debug" },
  { label: "エミュレーターで試す", num: "B", page: "appendix-b.html", anchor: "avd" },
  { label: "AOSP の読みどころ", num: "C", page: "appendix-c.html", anchor: "sources" },
];

function tocHtml() {
  const items = toc.map(entry => "part" in entry
    ? `      <li class="toc-part">${entry.part}</li>`
    : `      <li${entry.sub ? ' class="sub"' : ""}><a href="${entry.page}#${entry.anchor}"><span>${entry.num}</span>${entry.label}</a></li>`);
  return items.join("\n");
}

function pageNav(index: number) {
  const prev = pages[index - 1];
  const next = pages[index + 1];
  const prevHtml = prev ? `<a class="prev-page" href="${prev.file}">← ${prev.nav}</a>` : "<span></span>";
  const nextHtml = next ? `<a class="next-page" href="${next.file}">${next.nav} →</a>` : "";
  return `    <nav class="pagenav" aria-label="前後の章">${prevHtml}${nextHtml}</nav>\n`;
}

function legacyRedirect() {
  const items = Object.entries(anchorPage)
    .filter(([, page]) => page !== "index.html")
    .map(([anchor, page]) => `"${anchor}":"${page}"`).join(",");
  return `  <script data-legacy-redirect>\n` +
    `    // 単一ページ時代の #アンカー（/#flow など）を章ごとのページへ送る。\n` +
    `    const legacy = {${items}};\n` +
    `    const legacyId = location.hash.slice(1);\n` +
    `    if (legacy[legacyId]) location.replace(legacy[legacyId] + "#" + legacyId);\n` +
    `  </script>\n`;
}

function rewriteLinks(html: string, current: string) {
  return html.replace(/(<a\b[^>]*?)href="#([a-z0-9-]+)"/g, (_, head, anchor) => {
    if (anchor === "top") return `${head}href="#top"`;
    const page = anchorPage[anchor];
    if (!page) throw new Error(`未知のアンカー #${anchor}（${current}）。build-docs.ts の anchorPage に追加してください。`);
    return head + (page === current ? `href="#${anchor}"` : `href="${page}#${anchor}"`);
  });
}

const fill = (template: string, token: string, value: string) =>
  template.split(token).join(value);

// ローカルサーバー、単一 HTML、Vercel で同じ教材を使う。
export async function renderPage(page: Page) {
  const layout = await read("guide/layout.html");
  for (const token of ["%%TITLE%%", "%%DESCRIPTION%%", "%%EXTRA_HEAD%%", "%%TOC%%", "%%CONTENT%%", "%%PAGENAV%%"]) {
    if (!layout.includes(token)) throw new Error(`guide/layout.html に ${token} がありません。`);
  }

  const fragment = await read(`guide/pages/${page.file}`);
  let html = layout;
  html = fill(html, "%%TITLE%%", page.title);
  html = fill(html, "%%DESCRIPTION%%", page.description);
  html = fill(html, "%%EXTRA_HEAD%%", page.file === "index.html" ? legacyRedirect() : "");
  html = fill(html, "%%TOC%%", tocHtml());
  html = fill(html, "%%CONTENT%%", fragment);
  html = fill(html, "%%PAGENAV%%", pageNav(pages.indexOf(page)));
  return rewriteLinks(html, page.file);
}

export async function skillArchive() {
  // 学習者に配布するのはスキルと付録 B の補助ツールだけ。
  const skill = resolve(root, ".agents/skills/mydpc-lab");
  const files: Record<string, Uint8Array> = {};
  for (const name of ["SKILL.md", "agents/openai.yaml", "scripts/package.json", "scripts/relay.ts", "scripts/run.sh",
    "scripts/clean.sh", "scripts/mindthegapps.sh", "scripts/SyncSetupState.java",
    "scripts/overlay/AndroidManifest.xml", "scripts/overlay/res/values/arrays.xml"]) {
    files["mydpc-lab/" + name] = await Bun.file(resolve(skill, name)).bytes();
  }
  const archive = new Bun.Archive(files, { compress: "gzip" });
  return archive.bytes();
}

export const staticAssets = ["style.css", "guide.js", "images", "verification"];

if (import.meta.main) {
  const out = resolve(root, "docs/dist/site");
  await rm(out, { recursive: true, force: true });
  for (const page of pages) {
    await Bun.write(resolve(out, page.file), await renderPage(page));
  }
  for (const asset of staticAssets) {
    await cp(resolve(root, "docs", asset), resolve(out, asset), { recursive: true });
  }
  await Bun.write(resolve(out, "mydpc-lab.tar.gz"), await skillArchive());
  console.log(out);
}
