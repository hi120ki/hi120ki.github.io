---
title: A Security Checklist for Choosing an LLM Inference Provider
description: "Which endpoints honor zero data retention? Can tenants share a prompt cache? Here’s what to ask an inference provider and which controls to require before rollout."
authors: [hi120ki]
tags: [AI, Security, LLM]
slug: posts/20261226
image: /img/2026-12-26/ogp.jpg
---

# A Security Checklist for Choosing an LLM Inference Provider

A standard SaaS security review can miss some of the risks of LLM inference. Whether you use an inference API, a marketplace, a router, or a managed inference platform, your prompts and responses can pass through a provider's proxies, gateways, inference engines, and monitoring systems. Those prompts and responses contain the business data you're trying to protect.

<!-- truncate -->

**[→ 日本語版 / Japanese version](https://hi120ki.github.io/ja/blog/posts/20261226/)**

![Ink painting of a small bird perched on one of several torii gates in a stream](/img/2026-12-26/header.webp)

Much of that data is sensitive. In 2025 and 2026, a series of disclosures revealed vulnerabilities in inference infrastructure and gaps between what providers promised in their contracts and what their systems actually did. To assess the risk, you need to understand how a provider builds and operates its service.

I've turned the findings from public vulnerability reports, incidents, and empirical studies into questions you can ask during a security review. I hope they're useful whether you're choosing a new provider for a closed model or looking for a service to host an open-weight model.

## Implementation flaws and tenant isolation

An inference API relies on proxies to route requests and stream responses back to clients. When multiple customers share the same infrastructure, a bug in that routing logic can send one tenant's data to another.

### Protection against HTTP desynchronization

In 2025, Google disclosed a vulnerability in Vertex AI ([GCP-2025-059 / CVE-2025-11915](https://cloud.google.com/vertex-ai/generative-ai/docs/security-bulletins)). An internal proxy serving third-party models mishandled `Expect: 100-continue`. As a result, the proxy could deliver a streamed response to the client that sent the next request. Even on a managed inference platform, a bug in an HTTP proxy can compromise tenant isolation.

The [Inference Provider Desync Lab](https://github.com/hi120ki/inference-provider-desync-lab) uses a mock inference API written in Go to show how a proxy can send a stream to the wrong tenant when it reuses a backend connection. Both the HTTP/1.1 and HTTP/2 examples run locally without a model or an API key.

Streaming accounts for a large share of inference API traffic. I'd ask the provider four questions.

- Do the front-end proxy and the backend agree on how to interpret headers such as `Expect: 100-continue`, `Content-Length`, and `Transfer-Encoding`?
- Does the provider pool or reuse backend connections across tenants?
- Does the proxy rely solely on the order of requests and responses on a connection (FIFO) to match each stream to its request?
- Does any part of the request path downgrade HTTP/2 to HTTP/1.1?

If you run your own proxy or AI gateway in front of the inference API, include these cases in your integration tests. Before testing a live service, check the scope of its bug bounty program and get the provider's agreement.

### Caches and tenant isolation

[Stanford researchers reported at ICML 2025](https://arxiv.org/abs/2502.07776) that 8 of the 17 commercial LLM API providers they studied used prompt caching. At seven of those eight providers, users shared a global cache. The researchers found that differences in response times could reveal whether another organization had submitted a particular prompt.

Ask how the provider implements and configures its prompt and key-value (KV) caches. Does it share either cache across tenants or organizations? If so, what isolation guarantees does it offer, and can you turn off sharing?

## How to verify what a provider retains

### What does zero data retention cover?

In the [2026 breach at Fireworks AI](https://fireworks.ai/security-bulletins), an attacker obtained [Notion AI chat history](https://www.notion.com/security/advisories/security-incident-involving-a-third-party-ai-vendor) that Fireworks had stored despite Notion's zero data retention (ZDR) agreement. Fireworks honored ZDR for standard inference requests, but coverage depended on the feature and its configuration. Some features still retained data.

In December 2026, OpenRouter launched [Verified ZDR](https://openrouter.ai/blog/announcements/verified-zdr/). To qualify, providers must back up their contractual commitments with quarterly independent audits, continuous canary and fingerprint tests across all endpoints, and public disclosures about their security practices. Those requirements give customers more evidence to assess a provider's ZDR claims.

Retention rules also vary by model. Some frontier models require providers to retain data for a set period to verify that safeguards work and investigate abuse. Even a check that normally runs in transit without storing data can have exceptions. For example, [OpenRouter's screening for child sexual abuse material (CSAM)](https://openrouter.ai/blog/announcements/csam-screening/) may flag content for human review or legal preservation. You need to know where data goes when an exception applies.

The provider's own security practices matter, too. When [DeepSeek exposed a ClickHouse database without authentication](https://www.wiz.io/blog/wiz-research-uncovers-exposed-deepseek-database-leak), its `log_stream` table contained over a million log entries, including plaintext chat histories, API keys, and backend details. Check how the provider authenticates users and authorizes access to both the data it retains and the control plane.

If ZDR is a prerequisite, ask whether the agreement covers the entire service or only certain features, endpoints, and configurations. Get a list of exclusions and compare it with the features you plan to use. Does the provider enforce ZDR by default? If you enable it later, does the provider delete data it has already stored?

### Verification with honeytokens and canaries

Honeytokens and canaries can help you detect signs that someone has retained, forwarded, or accessed your inputs beyond the terms of your agreement. You include a URL that nobody would otherwise visit, a fake credential, or a traceable string in a prompt and watch for access or unexpected appearances elsewhere. A canary can alert you to a leak after the fact. It can't prevent one, and it generally won't tell you whether someone read the prompt or used it for training without making an external request.

For the investigation described in [Your AI supply chain needs canaries](https://www.dragos.com/blog/ai-supply-chain-security-canary-tokens), researchers sent roughly two million prompts containing canaries to inference providers. They found that at least three providers leaked data during processing and that marketplace resellers read and misused prompts. In one case, requests sent to a US provider with ZDR enabled were forwarded to a provider in China, which retained the data.

Honeytokens in prompts can also help detect prompt injection. Whichever use case you have in mind, stay within the scope of normal use of your own account. Decide in advance whom to notify and how to escalate an alert.

### Logs and telemetry

Logs and debugging tools can retain data even when the inference engine discards it. Ask whether logs, traces, or metrics can contain the full text of prompts or responses. Find out whether debug modes, crash dumps, or traffic mirroring can capture that data and whether you can disable each of them.

## Security controls you can enforce

Once you understand how a provider isolates tenants and handles data, look at the controls it gives you. Can you enforce the settings your organization needs across all the workloads that use the service?

### Replacing static API keys with workload identity federation

Inference API keys have monetary value. Attackers can [use them to run model distillation workloads or illegally resell access](https://www.wiz.io/blog/black-october-for-ai-developer-platforms). Many static API keys can remain valid for a long time, which extends the window for misuse if a key leaks. Rotating keys regularly also takes work.

Major providers have started supporting workload identity federation. It lets a workload exchange an OpenID Connect (OIDC) token for short-lived credentials.

- [Workload Identity Federation for the OpenAI API](https://developers.openai.com/api/docs/guides/workload-identity-federation)
- [Workload Identity Federation for the Anthropic Claude API](https://platform.claude.com/docs/en/manage-claude/workload-identity-federation)

Check whether the provider supports federation and how long the credentials it issues remain valid. Restrict the token audience and subject so that only workloads running on your infrastructure can obtain credentials.

If a provider requires static API keys, scope them by project and model, rotate them frequently, and inject them through a secrets manager. Combine these measures with the IP restrictions below.

### Network controls

Restricting where requests can originate and using private connections can limit what someone can do with leaked credentials. Look for support for all three controls.

1. Source IP allowlists
2. Mutual TLS (mTLS) with client certificates
3. Private endpoints or VPC connectivity through AWS PrivateLink, Azure Private Link, Google Cloud Private Service Connect, or VPC peering

Availability varies by provider and plan. Some providers reserve these options for enterprise customers. Check whether you can apply each control to an organization, a project, or an individual key. Can you disable the public endpoint? Can you combine private connectivity with IP restrictions or mTLS?

### Spending limits

Someone who gets hold of an API key can quickly run up a large inference bill. Check whether the provider lets you set separate budgets for each organization, project, workspace, service account, and API key.

What happens when spending reaches the threshold? A hard limit cuts off requests automatically. A soft limit sends an alert. Check whether you can use both and combine them with rate limits on requests and tokens to contain the damage.

### Audit logs

The provider should keep an immutable audit log of administrative actions through both the console and the API. That includes managing users, changing roles, creating API keys, and modifying workload identity federation settings. You should be able to forward these events to your security information and event management (SIEM) system to investigate unexpected changes.

It also helps to have metadata for inference calls, such as timestamps, usage, HTTP headers, and source IP addresses. Those records can help you investigate an incident and determine its scope even when a ZDR policy keeps prompt text out of the logs.

### Training opt-outs and retention for safety reviews

Many commercial LLM APIs exclude customer data from training by default. The terms can vary by plan and by how you submit data, particularly when you use evaluation features or send feedback. Check which defaults apply and how to opt out.

Even when a contract rules out training, the provider may retain data for safety reviews, legal compliance, or preservation orders. Review the contract and the data processing agreement (DPA) for each exception, how long the provider keeps the data, and what happens when you close the account.

### Where inference runs

To comply with rules on international data transfers and your own privacy policy, you need to know and control which countries and regions process your requests.

Can cross-region inference, load balancing, or failover send data outside the region you select? Can you disable that behavior? If you use a router or marketplace, find out whether it can forward requests to undisclosed resellers or upstream model developers and whether you can lock requests to a specific route.

Ask for the provider's public list of subprocessors. Will it notify you before the list changes, and can you object? Check both the service specifications and the contract to see whether the same regional restrictions apply to data at rest, inference processing, and billing metadata.

## Final thoughts

When a provider says it supports ZDR or excludes customer data from training, the next question is what happens to a request with the features and default settings you plan to use. Follow it through the proxies and caches, check which exceptions allow the provider to retain data, and identify any subcontractors that handle it.

I also recommend making controls that limit the damage from a credential leak a condition of adoption. These include workload identity federation, network restrictions, spending limits, and audit logs. After rollout, keep checking for unexpected data use with canaries and revisit your proxies and settings as the service changes.

## References

- [Workload Identity Federation for OpenAI and Anthropic with Terraform](https://hi120ki.github.io/blog/posts/20261220/)
- [Short-Lived OpenAI API Access Key](https://hi120ki.github.io/docs/ai-security/short-lived-key/)
- [Agent Platform Security Checklist](https://hi120ki.github.io/docs/ai-security/agent-platform-security-checklist/)
- [Data controls in the OpenAI platform](https://developers.openai.com/api/docs/guides/your-data)
- [API and data retention (Claude Platform Docs)](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
