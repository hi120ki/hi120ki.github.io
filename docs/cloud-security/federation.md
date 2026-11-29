---
sidebar_position: 2
title: Cross-Platform Cloud Identity Federation
description: "Replace static AWS IAM and Google Cloud Service Account keys with short-lived credentials using OIDC and SAML workload identity federation."
keywords:
  [
    cloud identity federation,
    OIDC,
    workload identity federation,
    AWS IAM,
    Google Cloud,
    short-lived credentials,
  ]
---

# Cross-Platform Federation

When building solutions that span multiple cloud/platform providers, authentication and authorization become critical concerns. Traditionally, long-lived credentials such as AWS IAM User access keys or Google Cloud Service Account keys have been used to enable programmatic access. However, these static credentials pose significant security risks:

- **Long validity period**: If these keys are leaked or compromised, attackers may have persistent access for months or even years.
- **Lack of clear ownership**: Keys are often shared among teams or embedded in automation, making it difficult to track who is responsible for their use.
- **Operational burden**: Rotating, revoking, and auditing static keys across multiple environments is complex and error-prone.

For these reasons, the use of static, long-lived credentials is strongly discouraged in modern cloud environments.

Instead, all major cloud providers now offer federation mechanisms that allow you to grant temporary, least-privilege access to resources. Federation enables users or workloads to authenticate using trusted identity providers (such as SAML, OIDC, or another cloud's identity service) and obtain short-lived credentials on demand. This approach offers several advantages:

- **Reduced risk**: Temporary credentials limit the window of opportunity for attackers, even if credentials are leaked.
- **Improved traceability**: Each session is tied to a specific user or workload, making auditing and incident response easier.
- **Centralized identity management**: You can manage access policies and identities in a single place, reducing administrative overhead.
- **Seamless cross-cloud access**: Federation makes it possible to securely access resources across AWS, Google Cloud, and other platforms without managing multiple sets of static keys.

In the following sections, we will provide step-by-step guides for setting up cross-cloud federation, including scenarios such as granting AWS resources access to Google Cloud resources and vice versa. By adopting federation, you can significantly enhance the security and manageability of your multi-cloud infrastructure.

## Accessing AWS Resources from Google Cloud

> **TBD (Content will be added in the future)**

## Accessing Google Cloud Resources from AWS

> **TBD (Content will be added in the future)**

## Accessing AWS Resources from GitHub Actions

> **TBD (Content will be added in the future)**

For a CloudFormation example of updating the GitHub Actions OIDC provider configuration for AWS IAM roles, see [GitHub ActionsでIAM Roleを使うときのOIDC issuer変更 (Japanese blog post)](https://hi120ki.github.io/blog/posts/20211018/).

## Accessing Google Cloud Resources from GitHub Actions

> **TBD (Content will be added in the future)**

## Related Guides

- [Short-Lived OpenAI API Access Key](https://hi120ki.github.io/docs/ai-security/short-lived-key/): Issuing temporary API keys using Google OAuth2/OIDC authentication.
- [Agent Platform Security Checklist](https://hi120ki.github.io/docs/ai-security/agent-platform-security-checklist/): Applying Workload Identity and short-lived credentials to AI agent platforms.
