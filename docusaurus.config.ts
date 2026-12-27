import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
  title: "hi120ki",
  tagline: "AI & Platform Security Engineering Notes and Technical Articles",
  favicon: "img/favicon.ico",

  // Set the production url of your site here
  url: "https://hi120ki.github.io",
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: "/",

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: "hi120ki", // Usually your GitHub org/user name.
  projectName: "hi120ki.github.io", // Usually your repo name.
  trailingSlash: true,

  onBrokenLinks: "throw",

  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "warn",
    },
  },

  future: {
    v4: {
      removeLegacyPostBuildHeadAttribute: true,
      useCssCascadeLayers: true,
      siteStorageNamespacing: true,
      fasterByDefault: false,
      mdx1CompatDisabledByDefault: false,
    },
  },

  clientModules: ["./src/clientModules/copyPageAnalytics.ts"],

  headTags: [
    {
      tagName: "link",
      attributes: {
        rel: "alternate",
        type: "text/plain",
        href: "https://hi120ki.github.io/llms.txt",
        title: "LLMs.txt",
      },
    },
    {
      tagName: "script",
      attributes: {
        type: "application/ld+json",
      },
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": "https://hi120ki.github.io/#website",
            url: "https://hi120ki.github.io/",
            name: "hi120ki",
            description:
              "Security engineering documentation and technical articles about AI security, cloud security, GitHub security, penetration testing, and web performance.",
            inLanguage: ["en", "ja"],
            publisher: {
              "@id": "https://hi120ki.github.io/#person",
            },
          },
          {
            "@type": "Person",
            "@id": "https://hi120ki.github.io/#person",
            name: "Hiroki Akamatsu",
            alternateName: "hi120ki",
            jobTitle: "AI & Platform Security Engineer",
            worksFor: {
              "@type": "Organization",
              name: "Mercari, Inc.",
            },
            url: "https://hi120ki.github.io/",
            image: "https://hi120ki.github.io/img/logo.png",
            sameAs: [
              "https://github.com/hi120ki",
              "https://www.linkedin.com/in/hi120ki",
              "https://x.com/hi120ki",
              "https://speakerdeck.com/hi120ki",
            ],
            knowsAbout: [
              "AI Security",
              "LLM Security",
              "AI Agent Security",
              "Model Context Protocol (MCP)",
              "Cloud Security",
              "GitHub Security",
              "Penetration Testing",
            ],
          },
        ],
      }),
    },
  ],

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: "en",
    locales: ["en", "ja"],
  },

  presets: [
    [
      "./src/presets/classicWithTextSitemap.ts",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          showLastUpdateTime: true,
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          // editUrl:
          //  "https://github.com/facebook/docusaurus/tree/main/packages/create-docusaurus/templates/shared/",
        },
        blog: {
          blogTitle: "hi120ki Blog — AI & Platform Security",
          blogDescription:
            "Technical articles on AI security, agent platform architecture, MCP authentication, cloud security, and penetration testing by Hiroki Akamatsu (hi120ki).",
          showReadingTime: true,
          showLastUpdateTime: true,
          feedOptions: {
            type: ["rss", "atom"],
            xslt: true,
          },
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          //editUrl:
          //  "https://github.com/facebook/docusaurus/tree/main/packages/create-docusaurus/templates/shared/",
          // Useful options to enforce blogging best practices
          onInlineTags: "warn",
          onInlineAuthors: "warn",
          onUntruncatedBlogPosts: "warn",
        },
        sitemap: {
          lastmod: "date",
          changefreq: null,
          priority: null,
          ignorePatterns: [
            "/blog/tags/**",
            "/ja/blog/tags/**",
            "/blog/page/**",
            "/ja/blog/page/**",
            "/blog/authors/**",
            "/ja/blog/authors/**",
            "/blog/archive/**",
            "/ja/blog/archive/**",
            // Exclude untranslated fallback docs under /ja/docs/ until Japanese translations exist
            "/ja/docs/**",
          ],
        },
        theme: {
          customCss: "./src/css/custom.css",
        },
        gtag: {
          trackingID: "G-HFTK2LYG43",
          anonymizeIP: true,
        },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    [
      "docusaurus-plugin-copy-page-button",
      {
        enabledActions: ["copy", "view"],
        placement: "auto",
        generateMarkdownRoutes: true,
      },
    ],
  ],

  themeConfig: {
    // Replace with your project's social card
    image: "img/logo.png",
    metadata: [
      {
        name: "keywords",
        content:
          "AI security, LLM security, AI agent security, MCP security, cloud security, GitHub security, penetration testing, hi120ki, Hiroki Akamatsu",
      },
      { name: "author", content: "Hiroki Akamatsu (hi120ki)" },
    ],
    navbar: {
      title: "hi120ki",
      logo: {
        alt: "hi120ki",
        src: "img/logo.png",
      },
      items: [
        {
          type: "docSidebar",
          sidebarId: "tutorialSidebar",
          position: "left",
          label: "Documents",
        },
        { to: "/blog", label: "Blog", position: "left" },
        {
          href: "https://github.com/hi120ki",
          label: "GitHub",
          position: "right",
        },
        {
          href: "https://www.linkedin.com/in/hi120ki",
          label: "LinkedIn",
          position: "right",
        },
        {
          type: "localeDropdown",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Sections",
          items: [
            {
              label: "About Me",
              to: "/",
            },
            {
              label: "Documents",
              to: "/docs/intro",
            },
            {
              label: "Blog",
              to: "/blog",
            },
          ],
        },
        {
          title: "Documents",
          items: [
            {
              label: "AI Security",
              to: "/docs/ai-security/intro",
            },
            {
              label: "AI Penetration",
              to: "/docs/ai-pentest/intro",
            },
            {
              label: "Cloud Security",
              to: "/docs/cloud-security/intro",
            },
            {
              label: "GitHub Security",
              to: "/docs/github-security/intro",
            },
            {
              label: "Pentest",
              to: "/docs/pentest/intro",
            },
            {
              label: "Web Performance",
              to: "/docs/web-performance/intro",
            },
          ],
        },
        {
          title: "Socials",
          items: [
            {
              label: "LinkedIn",
              href: "https://www.linkedin.com/in/hi120ki",
            },
            {
              label: "X",
              href: "https://x.com/hi120ki",
            },
            {
              label: "GitHub",
              href: "https://github.com/hi120ki",
            },
          ],
        },
        {
          title: "More",
          items: [
            {
              label: "GitHub Repository",
              href: "https://github.com/hi120ki/hi120ki.github.io",
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} hi120ki. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
