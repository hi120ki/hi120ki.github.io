---
sidebar_position: 1
title: GitHub Security Documentation
description: "Security architecture and governance guides for GitHub organizations and GitHub Apps, including Cloud KMS key protection and Custom Property rulesets."
keywords:
  [
    GitHub security,
    GitHub App,
    Google Cloud KMS,
    Custom Properties,
    repository rulesets,
  ]
---

# GitHub Security

Security controls and architectural practices for securing GitHub organizations, repositories, and GitHub App credentials at scale.

## Section Overview

- [Securing a GitHub App Private Key with KMS](./app.md): Storing and signing GitHub App JWTs with Google Cloud KMS to keep private keys out of application runtimes.
- [Custom Property based Security Controls](./custom-property-security-controls.md): Classifying repositories with GitHub Custom Properties and automating policy enforcement via rulesets.
