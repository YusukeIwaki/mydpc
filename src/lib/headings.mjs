import existing from "./legacy-headings.json" with { type: "json" };

// 見出しから目次を作る。移行前に公開した節だけは従来の URL と短い目次名を引き継ぐ。
export function guideHeadings() {
  let sectionId;
  let subsection = 0;
  return {
    name: "guide-headings",
    element: {
      filter: ["h2", "h3", "h4"],
      visit(node, ctx) {
        const page = ctx.data.astro.frontmatter;
        const title = ctx.textContent(node);
        const [alias, label = title] = existing[page.anchor]?.[title] ?? [];
        if (alias) ctx.setProperty(node, "id", alias);
        if (!/^\d+$/.test(page.number)) return;

        if (node.tagName === "h2") {
          const sections = page.sections ??= [];
          subsection = 0;
          sectionId = alias ?? `${page.anchor}-${sections.length + 1}`;
          ctx.setProperty(node, "id", sectionId);
          sections.push([sectionId, label]);
          ctx.setProperty(node, "data-number", `${page.number}.${sections.length}`);
        } else if (node.tagName === "h3" && page.subsections?.includes(sectionId)) {
          ctx.setProperty(node, "data-number", `${page.number}.${page.sections.length}.${++subsection}`);
        }
      },
    },
  };
}
