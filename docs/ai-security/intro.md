---
sidebar_position: 1
title: AI Security Documentation
description: "Practical guides and checklists for securing LLMs and AI agents, including local MCP server hardening, short-lived API keys, Google Cloud Model Armor, and agent platform isolation."
keywords: [AI security, LLM security, AI agent security, MCP security, Model Armor]
---

# AI Security

As AI systems like LLMs and agents become part of real products, new security problems appear. Traditional security tools are not enough to handle threats such as prompt injection, data leakage, and supply chain attacks on AI components. This section covers practical guides and tools to help you build and run AI systems more safely.

## Section Overview

- [Local MCP Server Security on Deployment](./local-mcp-security.md)
  Best practices for running local MCP servers safely, including access management, supply chain attack prevention, and version pinning.

- [Short-Lived OpenAI API Access Key](./short-lived-key.md)
  A tool that issues temporary OpenAI API keys through Google OAuth2 authentication, removing the risk of long-lived key exposure.

- [Model Armor Evaluator](./model-armor-evaluator.md)
  A hands-on guide to Google Cloud Model Armor, which filters both input prompts and AI responses to block prompt injection, harmful content, and sensitive data leakage.

- [Agent Platform Security Checklist](./agent-platform-security-checklist.md)
  A checklist for building secure AI agent platforms, covering sandbox isolation, network controls, credential management, observability, and prompt filtering.

## Related Blog Articles

- [Designing and Operating an Agent Kill Switch](https://hi120ki.github.io/blog/posts/20260809/): Why a kill switch requires an external control plane, staged shutdown, and tamper-proof evidence.
- [AI Security Action Items for the Second Half of 2026](https://hi120ki.github.io/blog/posts/20260701/): Actionable priorities for Okta Cross-App Access, agent identity, MCP tool permissions, sandboxing, and AIBOM.
- [How Secure Are Claude Managed Agents?](https://hi120ki.github.io/blog/posts/20260413/): Security review of Claude Managed Agents and per-user Credential Vault isolation.
- [Action Items for Agent Platform Security](https://hi120ki.github.io/blog/posts/20260223/): Detailed rationale behind the platform controls in the checklist above.
- [AI Security Challenges in 2026](https://hi120ki.github.io/blog/posts/20260103/): Industry-wide challenges across AI browsers, sandboxes, prompt guardrails, and MCP identity.
- [Weaponize the MCP - OAuth Phishing and Mitigations](https://hi120ki.github.io/blog/posts/20251123/): Analysis of OAuth consent phishing via unauthenticated DCR and mitigations using CIMD.
- [MCP Authentication and Authorization: State & Future](https://hi120ki.github.io/blog/posts/20250728/): Enterprise MCP authorization barriers, the confused deputy problem, and ID-JAG / Okta Cross-App Access.
