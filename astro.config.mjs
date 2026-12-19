import { guideHeadings } from "./src/lib/headings.mjs";
import { satteri } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

export default defineConfig({
  integrations: [mdx()],
  publicDir: "./docs",
  build: { format: "file" },
  devToolbar: { enabled: false },
  markdown: {
    processor: satteri({ hastPlugins: [guideHeadings], features: { smartPunctuation: false } }),
    shikiConfig: {
      theme: "github-light",
      transformers: [{
        name: "guide-code",
        pre(node) {
          const meta = this.options.meta?.__raw ?? "";
          const title = meta.match(/title="([^"]+)"/)?.[1];
          if (title) node.properties["data-title"] = title;
          if (/^copy\b/.test(meta)) this.addClassToHast(node, "copy");
          if (/^copy wide\b/.test(meta)) this.addClassToHast(node, "policy-example");
          delete node.properties.style;
        },
      }],
    },
  },
});
