import { expect, test } from "bun:test";

test("各 MDX の公開ページから教材内のファイルと節に移動できる", async () => {
  const ids = new Map<string, Set<string>>();
  const links: URL[] = [];
  for await (const source of new Bun.Glob("*.mdx").scan("src/content")) {
    const page = source.replace(/\.mdx$/, ".html");
    const anchors = new Set<string>();
    ids.set("/" + page, anchors);
    const html = await Bun.file("dist/" + page).text();
    new HTMLRewriter()
      .on("[id]", { element(el) {
        const id = el.getAttribute("id")!;
        expect(anchors.has(id), page + "#" + id).toBe(false);
        anchors.add(id);
      } })
      .on("[href], [src]", { element(el) {
        const link = new URL(el.getAttribute("href") ?? el.getAttribute("src")!, "https://guide.local/" + page);
        if (link.origin === "https://guide.local") links.push(link);
      } })
      .transform(html);
  }
  expect(ids.has("/index.html")).toBe(true);
  for (const { pathname, hash } of links) {
    const path = pathname === "/" ? "/index.html" : pathname;
    if (ids.has(path)) {
      if (hash) expect(ids.get(path)!.has(decodeURIComponent(hash.slice(1))), path + hash).toBe(true);
    } else {
      expect(await Bun.file("dist" + decodeURIComponent(path)).exists(), path).toBe(true);
    }
  }
});

test("章の各節に見出しと同じ番号のサイドメニューがある", async () => {
  for await (const page of new Bun.Glob("chapter-*.html").scan("dist")) {
    const html = await Bun.file("dist/" + page).text();
    const sections = new Map<string, string>();
    const menu = new Map<string, string>();
    let href = "";
    new HTMLRewriter()
      .on(".content > h2", { element(el) {
        sections.set(page + "#" + el.getAttribute("id"), el.getAttribute("data-number")!);
      } })
      .on(".toc .sub a", { element(el) { href = el.getAttribute("href")!; } })
      .on(".toc .sub a span", { text(chunk) {
        if (href.startsWith(page + "#") && chunk.text) menu.set(href, chunk.text);
      } })
      .transform(html);
    expect(sections.size).toBeGreaterThan(0);
    expect(menu).toEqual(sections);
  }
});
