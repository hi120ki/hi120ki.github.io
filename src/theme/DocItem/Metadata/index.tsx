import type { ReactNode } from "react";
import Head from "@docusaurus/Head";
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import type { WrapperProps } from "@docusaurus/types";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Metadata from "@theme-original/DocItem/Metadata";
import type MetadataType from "@theme/DocItem/Metadata";

type Props = WrapperProps<typeof MetadataType>;

export default function MetadataWrapper(props: Props): ReactNode {
  const { metadata, frontMatter } = useDoc();
  const { siteConfig, i18n } = useDocusaurusContext();

  const normalizedPermalink = metadata.permalink.endsWith("/")
    ? metadata.permalink
    : `${metadata.permalink}/`;
  const docUrl = `${siteConfig.url}${normalizedPermalink}`;

  const isUntranslatedFallback =
    i18n.currentLocale !== i18n.defaultLocale &&
    metadata.source.startsWith("@site/docs/");

  const keywords =
    Array.isArray(frontMatter.keywords) && frontMatter.keywords.length > 0
      ? frontMatter.keywords
      : undefined;

  const techArticleSchema = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    "@id": docUrl,
    mainEntityOfPage: docUrl,
    url: docUrl,
    headline: metadata.title,
    name: metadata.title,
    description: metadata.description,
    inLanguage: isUntranslatedFallback
      ? i18n.defaultLocale
      : i18n.currentLocale,
    ...(metadata.lastUpdatedAt
      ? { dateModified: new Date(metadata.lastUpdatedAt).toISOString() }
      : {}),
    author: {
      "@id": `${siteConfig.url}/#person`,
    },
    publisher: {
      "@id": `${siteConfig.url}/#person`,
    },
    isPartOf: {
      "@id": `${siteConfig.url}/#website`,
    },
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
  };

  return (
    <>
      <Metadata {...props} />
      <Head>
        {isUntranslatedFallback && (
          <meta name="robots" content="noindex, follow" />
        )}
        <script type="application/ld+json">
          {JSON.stringify(techArticleSchema)}
        </script>
      </Head>
    </>
  );
}
