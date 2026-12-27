import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import classic, { type Options } from "@docusaurus/preset-classic";
import type { LoadContext } from "@docusaurus/types";

export default function classicWithTextSitemap(context: LoadContext, options: Options) {
  const { sitemap } = options;
  if (sitemap === false) {
    return classic(context, options);
  }

  return classic(context, {
    ...options,
    sitemap: {
      ...sitemap,
      async createSitemapItems(params) {
        const createItems = sitemap?.createSitemapItems ?? params.defaultCreateSitemapItems;
        const items = await createItems(params);
        if (items.length > 0) {
          const urls = items.map(({ url }) => new URL(url).href);
          await writeFile(join(context.outDir, "sitemap.txt"), `${urls.join("\n")}\n`);
        }
        return items;
      },
    },
  });
}
