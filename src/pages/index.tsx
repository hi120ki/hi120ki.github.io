import type { ReactNode } from "react";
import Head from "@docusaurus/Head";
import Translate, { translate } from "@docusaurus/Translate";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";

import styles from "./index.module.css";

function HomepageHeader() {
  return (
    <header>
      <div className={styles.section}>
        <div className={styles.heroProfile}>
          <img
            src={require("@site/static/img/logo.png").default}
            alt="Hiroki Akamatsu Logo"
            className={styles.heroProfileLogo}
          />
          <div className={styles.heroProfileInfo}>
            <div className={styles.heroProfileName}>
              Hiroki Akamatsu - hi120ki
            </div>
            <div className={styles.heroProfileRole}>
              <Translate id="homepage.hero.role">
                AI & Platform Security Engineer
              </Translate>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.section}>
      <div className="container">
        <h2 className={styles.sectionTitle}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

function TimelineItem({
  date,
  title,
  details,
}: {
  date: string;
  title: string;
  details: (
    | string
    | {
        text: string;
        publications?: { title: string; url: string; slidesUrl?: string }[];
      }
  )[];
}) {
  return (
    <div className={styles.timelineItem}>
      <span className={styles.timelineDate}>{date}</span>
      <h3>{title}</h3>
      <ul>
        {details.map((detail, index) => {
          if (typeof detail === "string") {
            return <li key={index}>{detail}</li>;
          } else {
            return (
              <li key={index}>
                <div>{detail.text}</div>
                {detail.publications && detail.publications.length > 0 && (
                  <ul className={styles.publicationList}>
                    {detail.publications.map((publication, pubIndex) => (
                      <li key={pubIndex}>
                        <a
                          href={publication.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {publication.title}
                        </a>
                        {publication.slidesUrl && (
                          <>
                            {" "}
                            (
                            <a
                              href={publication.slidesUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Slides
                            </a>
                            )
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          }
        })}
      </ul>
    </div>
  );
}

export default function Home(): ReactNode {
  const { siteConfig, i18n } = useDocusaurusContext();
  const title = translate({
    id: "homepage.title",
    message: "Hiroki Akamatsu (hi120ki) — AI & Platform Security Engineer",
  });
  const description = translate({
    id: "homepage.description",
    message:
      "AI & Platform Security Engineer specializing in LLM infrastructure security, AI agent platforms, MCP authorization, cloud security, and penetration testing.",
  });
  const isDefaultLocale = i18n.currentLocale === i18n.defaultLocale;
  const pageUrl = isDefaultLocale
    ? `${siteConfig.url}/`
    : `${siteConfig.url}/${i18n.currentLocale}/`;

  const profileSchema = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${pageUrl}#profilepage`,
    url: pageUrl,
    name: title,
    description,
    inLanguage: i18n.currentLocale,
    mainEntity: {
      "@id": `${siteConfig.url}/#person`,
    },
  };

  return (
    <Layout title={title} description={description}>
      <Head>
        <script type="application/ld+json">
          {JSON.stringify(profileSchema)}
        </script>
      </Head>
      <HomepageHeader />
      <main>
        <Section
          id="about"
          title={translate({
            id: "homepage.about.title",
            message: "About Me",
          })}
        >
          <p>
            <Translate id="homepage.about.body">
              I am an AI & Platform Security Engineer focused on AI system
              security, including hands-on experience designing secure LLM
              infrastructure, authoring agent platform security guidelines, and
              researching attack surfaces specific to AI environments. Cloud
              security work spans Google Cloud, AWS, and Kubernetes, with
              particular depth in credential lifecycle management and policy
              enforcement at scale. I have investigated and published on prompt
              injection, unsafe agent behavior, and OAuth phishing in MCP
              environments, and share findings through technical articles and
              talks at AI engineering events in Japan.
            </Translate>
          </p>
        </Section>
        <Section
          id="experience"
          title={translate({
            id: "homepage.experience.title",
            message: "Professional Experience",
          })}
        >
          <TimelineItem
            date="May 2025 - Present"
            title="Mercari, Inc. — AI Security Engineer, Tech Lead (AI Security Team)"
            details={[
              {
                text: "Established security architecture for a company-wide LiteLLM-based LLM API proxy. Designed and implemented an OIDC-based short-lived API key issuance system (LLM Key Server), eliminating static LLM API keys across the organization with integrations for GitHub Actions and Google Apps Script.",
                publications: [
                  {
                    title:
                      "LLM Key Server: Providing Secure and Convenient Access to Internal LLM APIs",
                    url: "https://engineering.mercari.com/en/blog/entry/20251202-llm-key-server/",
                  },
                ],
              },
              {
                text: "Led architecture of the company’s internal MCP gateway with forward compatibility for upcoming enterprise authorization specs. Independently researched and published analysis of OAuth phishing attacks via unauthenticated Dynamic Client Registration in MCP.",
                publications: [
                  {
                    title:
                      "MCP Authentication and Authorization: Current State and Future",
                    url: "https://hi120ki.github.io/blog/posts/20250728/",
                  },
                  {
                    title: "Weaponize the MCP — OAuth Phishing and Mitigations",
                    url: "https://hi120ki.github.io/blog/posts/20251123/",
                  },
                  {
                    title: "MCP Authentication and Authorization",
                    url: "https://speakerdeck.com/hi120ki/mcp-authorization",
                  },
                ],
              },
              {
                text: "Authored comprehensive security guidelines for cloud-hosted AI agent environments, covering areas such as sandboxing, network controls, credential management, observability, prompt filtering, and supply chain security.",
                publications: [
                  {
                    title: "Designing and Operating an Agent Kill Switch",
                    url: "https://hi120ki.github.io/blog/posts/20260809/",
                  },
                  {
                    title:
                      "AI Security Action Items for the Second Half of 2026",
                    url: "https://hi120ki.github.io/blog/posts/20260701/",
                  },
                  {
                    title: "How Secure Are Claude Managed Agents?",
                    url: "https://hi120ki.github.io/blog/posts/20260413/",
                  },
                  {
                    title: "Action Items for Agent Platform Security",
                    url: "https://hi120ki.github.io/blog/posts/20260223/",
                  },
                  {
                    title: "AI Security Challenges in 2026",
                    url: "https://hi120ki.github.io/blog/posts/20260103/",
                  },
                ],
              },
              {
                text: "Conducted AI-specific security reviews for internal and external AI products, identifying risks such as prompt injection, data leakage, and unsafe agent behavior. Developed and maintained company-wide AI security guidelines and led organization-wide training programs.",
                publications: [
                  {
                    title:
                      "Mercari’s AI Security and Governance Practices for Accelerating Company-Wide Agent Adoption",
                    url: "https://speakerdeck.com/hi120ki/mercari-ai-security-conference-2026",
                  },
                  {
                    title:
                      "How Mercari Enables Company-Wide Claude Code Adoption and Shadow AI Countermeasures",
                    url: "https://atmarkit.itmedia.co.jp/ait/spv/2608/04/news002.html",
                  },
                  {
                    title:
                      "AI Governance Insights from Mercari: Surviving the AI Warring States Era",
                    url: "https://atmarkit.itmedia.co.jp/ait/articles/2606/05/news018.html",
                  },
                  {
                    title:
                      "4 Insights from My First Year as an AI Security Engineer",
                    url: "https://hi120ki.github.io/blog/posts/20260524/",
                  },
                  {
                    title:
                      "How Mercari’s AI Security Team is Securing AI Native",
                    url: "https://careers.mercari.com/en/mercan/articles/55843/",
                  },
                ],
              },
              {
                text: "Distributed and enforced Claude Code security settings organization-wide via MDM, applying role-based controls tailored for both developers and non-developers.",
                publications: [
                  {
                    title: "Claude Code Organization Settings",
                    url: "https://speakerdeck.com/hi120ki/claude-code-organization-settings",
                  },
                ],
              },
              {
                text: "Designed automated security check architecture for n8n AI workflows and mentored a junior engineer through implementation. Built a secure Devin Enterprise management platform in Go and GitHub Actions, including a custom Terraform provider, automated secret rotation, and API key lifecycle controls.",
                publications: [
                  {
                    title: "Barriers to Safe Devin Adoption and Automation",
                    url: "https://speakerdeck.com/hi120ki/devin-agent-harness-token-management",
                  },
                  {
                    title:
                      "Enabling AI Usage at Mercari with Secure Devin Management",
                    url: "https://engineering.mercari.com/en/blog/entry/20260403-secure-devin-management/",
                    slidesUrl:
                      "https://speakerdeck.com/hi120ki/secure-devin-management",
                  },
                  {
                    title:
                      "Security Challenges of Devin Discovered Through Operation",
                    url: "https://speakerdeck.com/hi120ki/devin-ai-security",
                  },
                ],
              },
            ]}
          />
          <TimelineItem
            date="Feb 2024 - Apr 2025"
            title="Mercari, Inc. — Security Engineer (Platform Security)"
            details={[
              {
                text: "Extended the internal Token Server for Google Cloud workloads: implemented OIDC-based short-lived credential issuance via a custom Go library, eliminating long-lived PATs and private keys. Led elimination of long-lived GitHub credentials across multiple service teams in a multinational organization.",
                publications: [
                  {
                    title:
                      "Removing GitHub PATs and Private Keys From Google Cloud: Extending Token Server to Google Cloud",
                    url: "https://engineering.mercari.com/en/blog/entry/20241203-token-server-google-cloud/",
                  },
                ],
              },
            ]}
          />
          <TimelineItem
            date="2022"
            title="Mercari, Inc. — Security Engineer (Intern)"
            details={[
              {
                text: "Identified missing attack techniques in Microsoft’s Threat Matrix for Kubernetes and documented them as an extended threat model. Contributed new attack detection rules to the Falco open-source repository and merged multiple Pull Requests into the official project.",
                publications: [
                  {
                    title:
                      "Restructuring the Kubernetes Threat Matrix and Evaluating Attack Detection by Falco",
                    url: "https://engineering.mercari.com/en/blog/entry/20220928-kubernetes-threat-matrix-and-attack-detection-by-falco/",
                  },
                ],
              },
            ]}
          />
          <TimelineItem
            date="2021"
            title="Recruit Co., Ltd. — Security Engineer (Intern)"
            details={[
              "Conducted vulnerability assessments on web applications and iOS applications. Built a source code parser to automate analysis of inspection targets, reducing manual effort in the assessment process.",
            ]}
          />
        </Section>
      </main>
    </Layout>
  );
}
