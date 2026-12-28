/**
 * Adapted from Docusaurus theme-classic SiteMetadata.
 * Copyright (c) Facebook, Inc. and its affiliates. MIT licensed.
 */
import type { ReactNode } from "react";
import Head from "@docusaurus/Head";
import { useLocation } from "@docusaurus/router";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { PageMetadata, useThemeConfig } from "@docusaurus/theme-common";
import {
  DEFAULT_SEARCH_TAG,
  useAlternatePageUtils,
} from "@docusaurus/theme-common/internal";
import SearchMetadata from "@theme/SearchMetadata";
import SiteMetadata from "@theme-original/SiteMetadata";

export default function SiteMetadataWrapper(): ReactNode {
  const { pathname } = useLocation();
  // Keep in sync with the /ja/docs/** sitemap exclusion until docs are translated.
  if (!/^\/(ja\/)?docs(\/|$)/.test(pathname)) {
    return <SiteMetadata />;
  }
  return <DocsMetadata />;
}

// The classic theme emits hreflang for all locales, including fallback pages.
// Docs have only one language, so omit the entire alternate language set.
function DocsMetadata(): ReactNode {
  const { i18n } = useDocusaurusContext();
  const { metadata, image } = useThemeConfig();
  const { createUrl } = useAlternatePageUtils();
  const url = createUrl({ locale: i18n.currentLocale, fullyQualified: true });
  const lang = i18n.localeConfigs[i18n.defaultLocale]!.htmlLang;

  return (
    <>
      <Head>
        <meta name="twitter:card" content="summary_large_image" />
        <body />
      </Head>
      {image && <PageMetadata image={image} />}
      <Head>
        <link rel="canonical" href={url} />
        <meta property="og:url" content={url} />
        <meta property="og:locale" content={lang.replace("-", "_")} />
        {i18n.currentLocale === "ja" && (
          <meta name="robots" content="noindex, follow" />
        )}
      </Head>
      <SearchMetadata tag={DEFAULT_SEARCH_TAG} locale={i18n.currentLocale} />
      <Head>
        {metadata.map((item, index) => (
          <meta key={index} {...item} />
        ))}
      </Head>
    </>
  );
}
