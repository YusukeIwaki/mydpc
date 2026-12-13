import { resolve } from "node:path";

const docs = resolve(import.meta.dir, "../../docs");
const read = (name: string) => Bun.file(resolve(docs, name)).text();
const [html, css, js] = await Promise.all(["index.html", "style.css", "guide.js"].map(read));

// ファイルを一つだけ渡しても、画像の拡大や図の操作ができるようにする。
let page = html!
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
