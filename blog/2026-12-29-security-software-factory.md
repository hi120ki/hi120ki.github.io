---
title: Building Security into a Software Factory
description: "How can we check every change against our security requirements when AI agents write code faster than we can review it? I look at where to automate checks and how to learn from production incidents."
authors: [hi120ki]
tags: [AI, Security, Agent]
slug: posts/20261229
image: /img/2026-12-29/ogp.png
---

# Building Security into a Software Factory

In [a paper on automating code review](https://arxiv.org/html/2605.30208v2#S2.F1), Meta reports that the average developer made 51% more code changes per month than a year earlier. Changes made with the help of AI agents accounted for at least 80% of that increase. As large language models (LLMs) get better at writing code and working independently, teams are experimenting with software factories and agent loops that let AI agents handle the entire development process. It's getting harder for security reviewers to keep up.

<!-- truncate -->

**[→ 日本語版 / Japanese version](https://hi120ki.github.io/ja/blog/posts/20261229/)**

![“Building Security into a Software Factory” alongside a diagram showing where security checks fit into the development workflow](/img/2026-12-29/header.webp)

import factory from "@site/static/img/2026-12-29/software-factory.webp";
import factorySecurity from "@site/static/img/2026-12-29/software-factory-security.webp";

How can we automatically check every change against our security requirements? And when we learn something in production, how can we put it to use the next time we build a feature?

I'd like to look at how we might keep software secure by building automated security checks into each stage of a software factory.

## How a software factory works

In this article, a _software factory_ is a system in which AI agents choose which features to build, implement and release them, and measure their impact in production.

<p className="text--center">
  <a href={factory} title="View the full-size diagram">
    <img src={factory} alt="Test results and code reviews feed back into implementation. Production data helps determine which issues to work on next." width="408" height="668" style={{ height: "auto" }} />
  </a>
</p>

There are two loops in the diagram. In the smaller loop, agents revise the implementation based on test results and code reviews. In the larger one, they look at what happened after the release to decide what to build next.

| Stage                                   | What the agents do                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------ |
| Business Planning / Customer Feedback   | Identify problems to solve based on business plans and customer feedback.            |
| Issue Intake / Prioritization           | Open and prioritize issues for new features, improvements, and bug fixes.            |
| Requirements / Specifications           | Define how the feature should work and what it takes to pass testing and review.     |
| Implementation Planning                 | Review the existing design and code, then decide what to change and in what order.   |
| Implementation                          | Follow the plan and revise the code based on test results and review comments.       |
| Testing / QA                            | Check that the feature works as specified and that existing features still work.     |
| Code Review / Approval                  | Review the changes and test results to decide whether to merge.                      |
| Release / Deployment                    | Deploy the approved changes to production and make the feature available to users.   |
| Production Monitoring / Impact Analysis | Measure the impact of the release and use the results to open and prioritize issues. |

These loops keep changes moving through the factory, but so far we have no way to check whether those changes meet our security requirements. A lot depends on the quality of the code the LLM generates.

I'm assuming we already follow [basic security practices](https://csrc.nist.gov/pubs/sp/800/218/final) such as managing secrets and permissions, requiring release approvals, keeping dependencies up to date, and protecting the software supply chain. Even then, we're missing a way to catch more complex vulnerabilities in generated code, including flaws in business logic. And if we catch one today, how do we make sure we'll catch a similar one next time?

## Where security fits into the workflow

[DevSecOps](https://owasp.org/projects/devsecops-guideline) teams already use static application security testing (SAST) to analyze source code and software composition analysis (SCA) to check dependencies. Once development outpaces human security review, I think we need agents working on security throughout the process as well.

What interests me most is whether an agent can use what it knows about a service to spot risks in a particular change. Can it read the spec for a new feature and work out how someone might misuse it? Could an incident we saw in one service happen in another?

Answering those questions requires an understanding of how each service works and why it was designed that way. Security engineers have often had to work through them case by case. Now an LLM can compare specs and code with past investigations and even write test cases for the change under review. That's the kind of work I'd like to automate.

<p className="text--center">
  <a href={factorySecurity} title="View the full-size diagram">
    <img src={factorySecurity} alt="Security agents work alongside each development stage. Incident findings feed back into issues, secure coding skills, and the security knowledge base." width="782" height="772" style={{ height: "auto" }} />
  </a>
</p>

I've divided the work among eight agents in the diagram to show what information each one receives, what it decides, and where the results go.

### Security Policies & Standards

Even within one company, legal and audit requirements can vary with the service and the data it handles. The Security Policies & Standards box at the top of the diagram is where we keep both the organization's security standards and the rules for each line of business.

If we write the rules into each agent's instructions, the design review might use a new standard while the tests still use the old one. Every agent should be able to look up the rules for the service in the same place. Wherever we can check a rule automatically, we can also build that check into tests and the release process.

### Security Research Agent

We may need to investigate the impact of a newly disclosed vulnerability in a library or a reported supply chain attack even if we haven't changed a line of code.

The Security Research Agent compares public information such as CVE records with the library versions and configurations each service uses. For each affected service, it opens an issue explaining how urgently we should act and why. If a fixed version is available, the agent prepares a patch to update the library. The patch follows the same path through testing, review, and release as any other change.

### Threat Modeling Agent

When we define the requirements for a new feature, we should consider how someone might use it in ways that harm users or the business.

Take a service that stores data separately for each customer. When someone requests a record by ID, the service needs to check whether they're allowed to read it. Skipping that check could expose another customer's data. This is an example of an [insecure direct object reference (IDOR)](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

Other scenarios depend on the rules of the feature itself. Can someone claim the same promotional reward twice? Can they add funds to their own account using someone else's payment method?

The agent uses these scenarios to spell out in the spec who can do what and under which conditions. We'll use the same scenarios again in design reviews and security tests.

### Security Architecture Review Agent

When a feature spans several services, it's easy for each team to assume another service has already performed a check. That's how the check can end up missing from every service. For each abuse scenario from threat modeling, the Security Architecture Review Agent works out which service should implement which safeguards.

The review also covers controls common to web applications. To prevent cross-site scripting (XSS), for example, the agent checks which escaping rules to use for each output context. To prevent SQL injection, it checks that the object-relational mapper (ORM) passes input values as parameters in SQL queries. The agent also identifies where to enforce rate limits and set security headers.

Including these decisions in the implementation plan gives the coding agent the information it needs to build in the safeguards from the start.

### Secure Coding Skills

How we meet a security requirement depends on the language, framework, and shared libraries we use in-house. We can give the coding agent reusable instructions, or skills, that explain which settings and implementation patterns are safe in each situation.

If we keep leaving the same review comment or an incident prompts us to change how we implement something, it's time to update the skill. The next time the agent builds a similar feature, we want the safeguard in the first version of the code.

### Security Test Case Agent

If we derive tests from the finished code, the tests can miss the very cases we overlooked during implementation. Writing tests in the same agent session can make this worse. The agent may take the behavior it just implemented as the expected result, even when that behavior is wrong.

The Security Test Case Agent draws on the abuse scenarios from threat modeling, the safeguards chosen during design review, and past incidents. For each case, it specifies the preconditions, the steps to take, and how to tell whether the safeguard worked.

Suppose a service should reject an update. In addition to checking that it returns an error, we need to verify that the stored data hasn't changed. If the test exposes a problem, we add it to the regression suite so we can repeat it under the same conditions after the fix.

What matters here is keeping verification independent. Even if a different agent writes the tests, the coding agent could respond to a failure by changing the expected result to match its implementation.

One way to prevent that is to manage security requirements and test acceptance criteria independently of the implementation and require a separate review for changes to either. For example, we could [keep validation scenarios outside the codebase](https://factory.strongdm.ai/).

### Source Code Scanning Agent

In this design, the Source Code Scanning Agent uses an LLM for static analysis of the repository. It reads the changed functions, their callers, and any shared code they rely on. It checks whether the safeguards we agreed on during design made it into the code and whether patterns that caused problems in the past still appear elsewhere.

Whether a finding matters in practice depends on how we configure and use the service. The agent tells both testers and code reviewers which code raised the concern, why, and what they still need to verify at runtime. Claude Security and Codex Security are two products we can use here.

### Red Team Agent

A [red team exercise](https://csrc.nist.gov/glossary/term/red_team_exercise) typically simulates real attacks to assess the defenses of an organization or system as a whole. I'm using the term Red Team Agent in a narrower sense here. Its job is to check whether security requirements hold throughout a sequence of actions that spans multiple services.

Suppose the registration code lives in another repository and an external provider handles identity verification. Some features must remain unavailable until the provider verifies the user's identity. How much can we tell about whether that restriction holds from the code in our own repository?

We can set up a test environment that closely mirrors production. Within the authorized scope, the agent walks through the process from registration to first use with a test account. It also consults the source code to check whether interactions between services allow unintended actions. It sends the results back to testing and code review.

Microsoft has already [reported the misuse of ARTEX, an AI agent framework, in real attacks](https://www.microsoft.com/en-us/security/blog/2026/11/25/what-defenders-need-to-know-artex-agentic-ai-framework-threat-actors-abuse/). I want us to be able to repeat these checks as we change the services we run.

Anthropic offers [Red Team Access](https://www.anthropic.com/news/cyber-verification-program) through its Cyber Verification Program for Claude. OpenAI offers access to specialized models through [Daybreak Red](https://openai.com/daybreak/), and Google has the [Fairwind Program](https://deepmind.google/fairwind-program/). These programs support security testing within an authorized scope.

### Security Release Gate

Has everyone who needs to approve the change signed off? Is the artifact we're about to deploy the one we tested? We can enforce those conditions with deterministic checks outside the agent. An LLM can help assess what the change affects and summarize the test results. Together, these checks help us decide whether it's safe to release.

We can configure CI/CD to block merges and deployments until a change meets all the requirements. To reduce the review workload, we can [automatically approve low-risk changes](https://arxiv.org/abs/2605.30208). We decide in advance which security tests, source code scans, and Red Team Agent checks to require for each type of change, based on its scope. Only low-risk changes that pass every required check qualify for automatic approval.

Even a one-line change to the way we calculate fees should go to someone who understands the business and how the service works. We should also rule out automatic approval when a change has a large impact, when we can't assess the risk, or when compliance or audit requirements call for human review.

At deployment time, we should [verify the artifact's signature and build provenance](https://slsa.dev/spec/v1.2/verifying-artifacts) to confirm that we built it from the approved change. That way, we can limit releases to artifacts that passed both quality checks and security tests.

### Security Monitoring Agent

After a release, the Security Monitoring Agent watches incoming requests and tracks where errors occur in production. The overall error rate may hold steady even as one feature starts receiving an unusual concentration of requests.

When that happens, the agent compares the activity with normal usage patterns and reviews recent releases to assess the impact. If it suspects a security incident, it sends the Incident Response Agent the relevant logs and a summary of what changed, when it started, and which feature was involved.

### Incident Response Agent

The Incident Response Agent investigates what happened and which users or data the incident affected. To help responders decide what to do, it separates what the logs and change history confirm from what we still don't know.

Once we understand the cause, we open an issue for the fix and send it back through the development loop. I'd also want to know why we implemented the feature that way and why we missed the problem before release.

What we learn about how to implement the feature goes into Secure Coding Skills. The conditions that led to the incident and the gaps in our earlier checks go into the Security Knowledge Base. Both updates help prevent a recurrence.

### Security Knowledge Base

One team may have dealt with an incident and taken steps to prevent it from happening again. Another team building a similar feature in the same line of business may never hear about it. We need a shared record of which feature was involved, what happened, under what conditions, and how we could have detected it.

That's why I drew arrows from the knowledge base to the agents responsible for writing test cases, scanning source code, and testing across services. Each agent can use past incidents to expand what it checks.

An error in an investigation can spread through this feedback loop and affect code and tests across several services. Production logs and external reports can also contain text written by third parties. We need to [distinguish external input from instructions to the agent](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) and avoid copying text straight from logs into skills.

We should keep skills and the knowledge base under version control just as we do with code. When we review an update, we should look at the investigation that prompted it alongside the proposed changes. Before rolling out a revised skill to other teams, we should check that the code it generates still meets our security requirements.

## Closing thoughts

As AI agents become a routine part of development, I want to spend my time as a security engineer building systems that can prevent problems even when I'm not there to review a change. If software development and attacks both happen at machine speed, we need to be able to respond and ship fixes at that speed too. That takes investment in the tools and a way to put what we learn back into them.

Once agents handle the checks we repeat every day, we can focus on designing the loops they work in. When our understanding of the business or the service helps us spot a new risk, we can decide where in the process to address it and how. In terms of the diagram, we'll keep adding agents and arrows.

I think building a development platform that supports those improvements will become a central part of security engineering. That's where I'd invest if we want to ship software faster and make it more secure.

## References

### Software factories and development platforms

- [Operator vs Foundation](https://hi120ki.github.io/blog/posts/20261227/)
- [Software Factories And The Agentic Moment](https://factory.strongdm.ai/) (StrongDM)
- [Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/) (OpenAI)
- [Symphony](https://github.com/openai/symphony) (OpenAI)
- [Minions: Stripe’s one-shot, end-to-end coding agents—Part 2](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2)
- [How we built a software factory to drive Astro’s GitHub issue count to zero](https://blog.cloudflare.com/astro-issue-triage/) (Cloudflare)
- [Running a Software Factory Efficiently at Uber Scale](https://www.uber.com/us/en/blog/efficient-software-factory/)
- [Beyond the Software Factory: Ubie's in-house cloud agent platform for the whole company](https://zenn.dev/ubie_dev/articles/45501469c9c044) (in Japanese)

### DevSecOps and security requirements

- [Secure Software Development Framework (SSDF) Version 1.1](https://csrc.nist.gov/pubs/sp/800/218/final) (NIST SP 800-218)
- [OWASP DevSecOps Guideline](https://owasp.org/projects/devsecops-guideline)
- [OWASP Application Security Verification Standard](https://asvs.owasp.org/)
- [Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) (OWASP)

### Red team exercises and security testing across services

- [Red Team Exercise](https://csrc.nist.gov/glossary/term/red_team_exercise) (NIST)
- [What defenders need to know about ARTEX, the agentic AI framework threat actors abuse](https://www.microsoft.com/en-us/security/blog/2026/11/25/what-defenders-need-to-know-artex-agentic-ai-framework-threat-actors-abuse/) (Microsoft)
- [Expanding the Cyber Verification Program](https://www.anthropic.com/news/cyber-verification-program) (Anthropic)
- [OpenAI Daybreak](https://openai.com/daybreak/)
- [The Fairwind Program: Gemini Cyber Models for Defenders](https://deepmind.google/fairwind-program/) (Google DeepMind)

### Automating code review and releases

- [Automating Low-Risk Code Review at Meta: RADAR, Risk Calibration, and Review Efficiency](https://arxiv.org/abs/2605.30208)
- [How Anthropic secures its AI-native software development lifecycle](https://claude.com/resources/articles/how-anthropic-secures-its-ai-native-software-development-lifecycle)
- [Build: Verifying artifacts](https://slsa.dev/spec/v1.2/verifying-artifacts) (SLSA)

### Incident response and feedback loops

- [Incident Response Recommendations and Considerations for Cybersecurity Risk Management](https://csrc.nist.gov/pubs/sp/800/61/r3/final) (NIST SP 800-61 Rev. 3)
- [Postmortem Culture: Learning from Failure](https://sre.google/sre-book/postmortem-culture/) (Google)
- [LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) (OWASP)
