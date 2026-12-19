import existing from "./legacy-headings.json";
import type { MDXInstance } from "astro";

interface Frontmatter {
  title: string;
  description: string;
  order: number;
  nav?: string;
  label?: string;
  number: string;
  anchor: string;
  part?: string;
  sections?: [anchor: string, label: string][];
  legacy?: string[];
}

const modules = import.meta.glob<MDXInstance<Frontmatter>>("../content/*.mdx", { eager: true });

export const pages = Object.entries(modules).map(([path, page]) => {
  const slug = path.split("/").pop()!.replace(/\.mdx$/, "");
  const data = page.frontmatter;
  const title = /^\d+$/.test(data.number) ? `第${data.number}章 ${data.title}` : data.title;
  return {
    ...data, title, nav: data.nav ?? title, label: data.label ?? data.title,
    slug, file: slug + ".html", Content: page.Content,
  };
}).sort((a, b) => a.order - b.order);

// 旧版の /#flow などのブックマークを、該当する章へ案内する。
const aliases: Record<string, Record<string, string[]>> = existing;
export const legacy = Object.fromEntries(pages.filter(page => page.slug !== "index").flatMap(page =>
  [page.anchor, ...Object.values(aliases[page.anchor] ?? {}).map(([id]) => id), ...(page.legacy ?? [])]
    .map(id => [id, page.file])
));
