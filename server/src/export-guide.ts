import { resolve } from "node:path";

const docs = resolve(import.meta.dir, "../../docs");
const read = (name: string) => Bun.file(resolve(docs, name)).text();

// 章ごとに分かれたページを、配布用の単一 HTML にまとめる。
const order = [
  "index.html", "chapter-1.html", "chapter-2.html", "chapter-3.html", "chapter-4.html",
  "roadmap.html", "appendix-a.html", "appendix-b.html", "appendix-c.html",
];
const firstAnchor: Record<string, string> = {
  "index.html": "intro", "chapter-1.html": "flow", "chapter-2.html": "ch2",
  "chapter-3.html": "policy", "chapter-4.html": "reporting", "roadmap.html": "roadmap",
  "appendix-a.html": "debug", "appendix-b.html": "avd", "appendix-c.html": "sources",
};
const [css, js, ...pages] = await Promise.all(["style.css", "guide.js", ...order].map(read));

// 先頭ページを外枠にして、残りのページの section を順に差し込む。
const sections = pages.slice(1)
  .flatMap(html => [...html!.matchAll(/<section\b[\s\S]*?<\/section>/g)].map(m => m[0]))
  .join("\n\n");
let page = pages[0]!
  // 旧 URL 用のリダイレクトは単一 HTML では不要。
  .replace(/<script data-legacy-redirect>[\s\S]*?<\/script>\n/, "")
  .replace("    <nav class=\"pagenav\"", () => `${sections}\n\n    <nav class="pagenav"`)
  // 前へ・次へは単一 HTML では使わない。
  .replace(/\s*<nav class="pagenav"[^>]*>[\s\S]*?<\/nav>/, "")
  // ページ間リンクを、同じファイル内のアンカーに戻す。
  .replaceAll(/href="[a-z-]+\d?\.html#([a-z0-9-]+)"/g, 'href="#$1"')
  .replaceAll(/href="(index|chapter-1|chapter-2|chapter-3|chapter-4|roadmap|appendix-a|appendix-b|appendix-c)\.html"/g,
    (_, name) => `href="#${firstAnchor[`${name}.html`]!}"`)
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`)
  .replace('<script defer src="guide.js"></script>', "")
  .replace("</body>", () => `<script>\n${js}\n</script>\n</body>`)
  .replaceAll(/href="images\/[a-z]+\.png"/g, 'href="#viewer"');

for (const file of new Set(page.match(/images\/[a-z]+\.png/g))) {
  const bytes = await Bun.file(resolve(docs, file)).bytes();
  page = page.replaceAll(file, "data:image/png;base64," + Buffer.from(bytes).toString("base64"));
}
const path = resolve(docs, "dist/MyDPC.html");
await Bun.write(path, page);
console.log(path);
