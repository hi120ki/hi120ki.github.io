---
title: AI Security Challenges in 2027
description: "How do we protect AI agents as they become more valuable targets and keep up with AI-assisted attacks? I look back at 2026 and examine seven trends in AI security for 2027."
authors: [hi120ki]
tags: [AI, Security, Agent, LLM, MCP, OAuth]
slug: posts/20270101
image: /img/2027-01-01/ogp.jpg
---

# AI Security Challenges in 2027

In 2026, the work of securing AI agents shifted from individual experiments to designing and operating shared infrastructure. In January, I wrote [AI Security Challenges in 2026](https://hi120ki.github.io/blog/posts/20260103/). Six months later, I set out my priorities in [AI Security Action Items for the Second Half of 2026](https://hi120ki.github.io/blog/posts/20260701/). The pace of change picked up in the fall. Personal agents gained a wider following, first with OpenClaw and then with consumer products like Muse. AI-assisted attacks also intensified.

<!-- truncate -->

**[→ 日本語版 / Japanese version](https://hi120ki.github.io/ja/blog/posts/20270101/)**

![Ink painting of a sheep with curled horns beside the words “AI Security Challenges in 2027”](/img/2027-01-01/header.webp)

_In Japan, New Year's cards often feature the year's zodiac animal. I chose this sheep because 2027 is the Year of the Sheep._

Those changes have brought two questions into focus. For **Security for AI**, how do we protect AI systems as they become more valuable targets? For **AI for Security**, how do we build defenses that can withstand the growing volume and speed of AI-assisted attacks? To help decide where to invest in 2027, I'll look back at what changed in 2026 and use the problems we still haven't solved as the starting point for this year's outlook.

## A look back at AI security in 2026

In January, I singled out agent platforms as an area worth investing in. I thought that if multiple agents ran on the same platform, teams could implement authentication, authorization, logging, and guardrails once for all of them.

### Shared infrastructure for agents

In my May post, [4 Insights from My First Year as an AI Security Engineer](https://hi120ki.github.io/blog/posts/20260524/), I described an AI agent in terms of its inputs, outputs, tools, and system prompt. Over the past year, it became easier to use shared infrastructure to authorize tool calls and isolate the environments where agents run code.

#### Okta XAA and MCP's move to CIMD

Standards for authentication and authorization advanced faster than I expected at the beginning of the year.

[Okta Cross App Access](https://www.okta.com/solutions/cross-app-access/) (XAA) became ready for production in the first half of 2026. XAA is an open protocol based on the [Identity Assertion JWT Authorization Grant (ID-JAG)](https://datatracker.ietf.org/doc/draft-ietf-oauth-identity-assertion-authz-grant/), an OAuth extension under development at the IETF. Okta, acting as the organization's identity provider (IdP), brokers authorization between applications and handles the token exchange.

[Anthropic adopted XAA for Claude Enterprise](https://claude.com/blog/enterprise-managed-auth), and several SaaS providers added support. We're seeing wider adoption of [Enterprise Managed Authorization](https://blog.modelcontextprotocol.io/posts/enterprise-managed-auth/), which lets administrators manage access centrally through the IdP. Users can connect apps without going through an OAuth consent screen each time.

Another change involved how clients register with the Model Context Protocol (MCP), the standard for connecting agents to external tools and data sources. Under the previous specification, Dynamic Client Registration (DCR) allowed clients to register without prior approval from an administrator. That made it difficult for operators of authorization servers to control which clients could connect.

The [July 2026 revision of the MCP specification (`2026-07-28`)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) formally deprecated DCR in favor of Client ID Metadata Documents (CIMD). With CIMD, a client publishes its metadata at a URL that serves as its identifier. Claude.ai switched its connections from DCR to CIMD in November.

With a stable identifier for each client, operators can maintain an allowlist on the authorization server. I haven't been able to establish how widely the ecosystem has adopted CIMD, so teams still need to replace integrations that depend on DCR and keep new ones from using it.

#### Standardized sandboxes and managed agent services

As I wrote in my February post, [Action Items for Agent Platform Security](https://hi120ki.github.io/blog/posts/20260223/), agents with access to a file system, a shell, and a network need an isolated environment. In 2026, a consensus emerged that an ordinary container alone provides too little isolation for agent workloads.

The three approaches that gained ground were microVMs such as Firecracker, system call isolation with gVisor, and lightweight V8 isolates. Alongside specialist vendors such as [E2B](https://e2b.dev/) and [Daytona](https://www.daytona.io/), sandbox options emerged on Cloud Run, [GKE](https://cloud.google.com/blog/products/containers-kubernetes/agentic-ai-on-kubernetes-and-gke), and AWS. Common requirements include isolating the host kernel, restricting outbound network access with allowlists, protecting configuration files against writes, and keeping credentials separate from the sandbox.

Integrated services also entered public beta, including [Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview) in April and the [OpenAI Agents API](https://openai.com/index/introducing-the-agents-api/) in September. In [How Secure Are Claude Managed Agents?](https://hi120ki.github.io/blog/posts/20260413/), I looked at how the service separates the inference harness (the brain) from the execution environment (the hands). Credentials stay in a vault outside the sandbox. Moving older, self-managed agents to a managed service or a standard sandbox has become a realistic option.

#### Multiple agents, A2A, and the return to MCP

Despite the early hype, adoption of multi-agent systems and the Agent2Agent (A2A) protocol has been quiet and steady.

At the same time, teams began to reconsider how much to split up a task. Anthropic's guidance suggested that for many tasks where each step depends on the one before it, a single agent loop in one session with dynamic tool loading and Skills can be faster, cost less, and preserve more context than dividing the work among subagents.

One agent connected to several MCP servers has become a common arrangement. For a while, teams used command-line tools to cut down on the context that tool definitions consumed. Now that agents can discover tools as needed, there's less reason to give them broad command-line access. That has shifted interest back to MCP, where authentication and authorization are easier to manage.

The [`2026-07-28` MCP specification](https://modelcontextprotocol.io/specification/2026-07-28) also supports long-running tasks through the `io.modelcontextprotocol/tasks` extension and allows two-way interaction. As an alternative to A2A, teams are putting agents behind MCP servers and delegating tasks to them.

### Agent permissions and production operations

Once the execution environment and authorization mechanisms are in place, the next decision is which actions to delegate and when a human should step in.

#### Browser automation and computer use

In January, I mentioned two browsers with built-in AI features. Both [ChatGPT Atlas](https://help.openai.com/en/articles/20001371-chatgpt-atlas-retirement) and the [desktop version of Arc](https://arc.net/) were discontinued in 2026.

Agents can still operate the Chrome browser you use every day through extensions such as [Claude in Chrome](https://claude.com/claude-in-chrome). During development, you can also use [Chrome DevTools MCP](https://developer.chrome.com/docs/devtools/agents/get-started/configuration/) to control a browser through its remote debugging port.

Computer use, including browser automation, got faster. When OpenAI introduced [Skydive](https://openai.com/index/meet-skydive/) in December, it measured how long it took the model to see new information on the screen and click in response. OpenAI used GPT-6.1 Terra for both Skydive and ChatGPT's existing computer use feature. Compared with ChatGPT's Fast tier, Skydive responded 17 times as fast on its Default tier and 26 times as fast on its Fastest tier.

If an agent can operate a browser that's already signed in to an internal service's admin console, it can change settings through the UI without ever receiving an API key for that service. For an initial rollout, I'd start with tasks that don't require signing in. Where sign-in is necessary, I'd use a dedicated browser profile, limit the account's permissions, and log the agent's actions.

#### SRE agents and human approval

In January, I used SRE agents as an example of agentic operations. An agent investigating an outage needs different permissions from one that can change production settings. If the agent can make changes, it's worth limiting both the tools it can use and the range of values it can set.

Keeping a human in the loop (HITL) can lead to approval fatigue. Ask people to confirm every action and they may start clicking Allow without reading the request. In 2026, features such as Auto Mode made it easier to let agents act independently within predefined limits and reserve human approval for actions that are difficult to undo.

#### Kill switches, audit logs, and recoverability

What happens if an agent starts doing something dangerous while nobody is watching? How do you find out and stop it? In my August post, [Designing and Operating an Agent Kill Switch](https://hi120ki.github.io/blog/posts/20260809/), I described how to put the kill switch outside the agent's control so it can't disable or bypass it.

When an agent acts on a user's behalf through OAuth, the connected service's audit log may make the user's actions indistinguishable from the agent's. A session ID can tie together the original request, the tools the agent called, the arguments it passed, and the result of each external API call. Those records need to be somewhere the agent can't alter them.

Suppose you've stopped an agent, but it has already changed several production settings. You need to establish which changes went through and which ones to undo. That's why the recoverability I discussed in July depends on having both a record of what happened and a way to roll it back.

#### Shadow AI and the AI bill of materials

To make sense of those logs, you first need to know who uses which agents in the organization and which services each agent can access. That inventory needs to include forgotten experiments and the permissions they still hold. It's also a starting point for developing incident response procedures using the [CoSAI AI Incident Response Framework](https://github.com/cosai-oasis/ws2-defenders) I mentioned in January.

One way to identify shadow AI is to compare endpoint and network observations with OAuth connections and what users report. An MCP gateway can also centralize control over connections, authentication, and logging.

In July, I wrote about the AI bill of materials (AIBOM), a machine-readable inventory of the models, data, tools, guardrails, and other components of an AI system. Both [CISA](https://www.cisa.gov/resources-tools/resources/software-bill-materials-ai-minimum-elements) and [OWASP](https://owaspaibom.org/) have published work on this. If a vulnerability turns up in a tool, an up-to-date inventory helps you find the agents that use it and the services that might be affected.

### Finding and fixing vulnerabilities with AI

Agents that review and fix code bring Security for AI and AI for Security together. If you want an agent to fix a vulnerability, you also need to decide which repositories it can read and what it's allowed to change.

#### The cybersecurity capabilities of frontier models

In April, Anthropic announced [Project Glasswing](https://www.anthropic.com/glasswing), an effort to use frontier models to find and fix vulnerabilities in critical software. The UK AI Security Institute (AISI) measured the length of cybersecurity tasks that models could complete without help, using the time a human expert would need for each task. In its [Frontier AI Trends Report](https://www.aisi.gov.uk/frontier-ai-trends-report), AISI found that this length roughly doubled every eight months.

In November, Microsoft reported that several threat groups had used the [ARTEX](https://www.microsoft.com/en-us/security/blog/2026/11/25/what-defenders-need-to-know-artex-agentic-ai-framework-threat-actors-abuse/) AI agent framework in real attacks.

Defenders have started using penetration testing agents such as [XBOW](https://xbow.com/) and code review agents such as [Claude Security](https://claude.com/blog/claude-security-public-beta) and [Codex Security](https://openai.com/index/codex-security-now-in-research-preview/). Some teams apply for access to specialized red team tiers that refuse fewer requests. Where access is limited, teams have also evaluated the standard version of [GLM-5.3](https://huggingface.co/zai-org/GLM-5.3), which has scored well on cybersecurity tasks. Others have evaluated variants of GLM-5.3 and [DeepSeek V4.1 Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) with reduced refusal behavior, including so-called abliterated models, through inference providers or on their own infrastructure.

Whether a finding in the source code affects a running service depends on how the service is configured and used. Ruling out false positives, fixing the affected services, and releasing the changes all involve the teams and processes that normally ship the software.

#### Agent loops, software factories, and QA

In 2026, more development teams started using agent loops and software factories to automate the entire development process. In my December post, [Building Security into a Software Factory](https://hi120ki.github.io/blog/posts/20261229/), I looked at which security checks agents could handle at each stage of development.

import factorySecurity from "@site/static/img/2026-12-29/software-factory-security.webp";

<p className="text--center">
  <a href={factorySecurity} title="View the full-size diagram">
    <img src={factorySecurity} alt="Eight security agents work alongside the software development process. Threat modeling and design reviews inform test cases, and lessons from incidents feed back into development." width="782" height="772" loading="lazy" style={{ height: "auto" }} />
  </a>
</p>

Consider the loop between implementation and QA in the diagram. Suppose the agent implementing a feature misreads the specification. If it writes tests based on the code it just produced, the tests can reflect the same misunderstanding.

## Unfinished work going into 2027

If a human has to reread all the code and every test to catch mistakes like that, reviews will take a long time. One question I find particularly difficult is how much confidence we can place in an agent's own checks.

### How much can we trust an LLM judge?

Teams now use LLM judges for vulnerability assessments, background monitoring for risky behavior, and QA in software factories. A judge can reach different conclusions about the same input, and instructions in the material under review can influence its decision.

In software development, what we ultimately want to know is **whether the software does what people intended**. When agents write the specification, implement it, test the code, and run it, things can go wrong at each step.

- **From intent to specification.** The specification or prompt may leave out a permission boundary or business rule that a person took for granted.
- **From specification to code.** The generated code and tests may agree on a superficial reading of the requirements while violating an underlying security assumption.
- **From code to execution.** External data, tool responses, or shared memory may change the goal the agent pursues at runtime.

One of the biggest technical challenges we carry into 2027 is deciding what to enforce through policies and sandboxes, what to verify with tests, and what to leave to an LLM judge.

### Agent identity and just-in-time delegation

I listed agent identity as a priority in July. We need to be able to trace an agent's actions back to the person who requested them. We also need to decide how much of that person's authority to delegate to the agent.

Even a read-only OAuth scope can expose confidential information that has nothing to do with the task. Moving sensitive data to a separate tenant or limiting the tools available through MCP can help. For writes and privileged operations, there's a strong case for just-in-time (JIT) delegation that limits access to the resources and time the task requires.

Anthropic is experimenting with [Workload Authorization Grant](https://claude.com/resources/articles/workload-authorization-grant). It remains to be seen which approach will become standard. There are also practical issues to resolve, including adapting existing workloads and local tools to use credential vaults or proxies that attach credentials to requests, and processing sensitive data in tool responses without passing it to the model.

### Contamination and provenance of shared context and Agent Skills

In January, I wrote about indirect prompt injection when multiple agents share context through retrieval-augmented generation (RAG) or memory. Malicious instructions that find their way into shared information can affect other agents long after the initial interaction. Reusable Agent Skills pose a similar problem.

Recording a hash lets you check whether a Skill has changed since you downloaded it. It won't tell you whether the Skill was already compromised when you got it. You need to know who created it and what sources they relied on. That provenance helps you work out how far a problem has spread and where to remove the affected material.

### Personal agents at work

Using a personal agent at work means deciding both how to delegate permissions and how to share context. In 2026, [Grok Bot](https://docs.x.ai/grok-bot/overview), [Instinct](https://instinct.com/), [Dots](https://openai.com/index/introducing-dots/) in ChatGPT, and Anthropic's [Claude Duet](https://claude.com/resources/articles/claude-duet) were among the agents that could connect to multiple apps and keep working in the background.

In October, Meta [announced the launch of Muse in Japan](https://about.fb.com/ja/news/2026/10/muse-personal-ai-agent-launches-in-japan/) (in Japanese). [Muse](https://muse.ai/) connects to Gmail and Google Calendar to help with email and scheduling.

If I asked a personal agent to schedule a meeting with a client, I'd want it to share my availability. I wouldn't want it to send the titles of my internal meetings or the names of the people attending them. Of all the information the agent can read, what can it share for this particular task, and with whom? How do we enforce that distinction?

## Seven AI security trends I'm watching in 2027

While we work through those problems, I expect us to delegate more tasks to agents and give them broader permissions. Here's how I think that will affect the services we use every day and the way we build and operate them.

### More authority makes agents more valuable targets

I expect personal agents to reach many more consumers in 2027. Agents can already work with browsers and files on a PC. With products like Gemini on Android, they're also taking actions on smartphones. I think agentic commerce, where an agent makes purchases and payments on your behalf, will become more familiar.

As agents increasingly mediate how we use the internet, the targets that matter most to attackers will change. Taking over an agent's identity or the environment where it runs could become as valuable as stealing a browser cookie or hijacking a signed-in session.

Security practitioners have long called people the weakest link because even a well-protected system is vulnerable to human error. Starting in 2027, agents may begin to take on that role. It will become even more important to keep up with changes to the platforms and protocols that give a single agent so much authority.

### Wider adoption of agent identities and stronger protections

The Google Cloud console already offers a setting labeled “Use this client for an AI-powered agent” when you create an OAuth client. I expect more major cloud and SaaS providers to treat agents as distinct principals in 2027.

As workload identity systems such as [SPIFFE](https://spiffe.io/) gain ground, I expect teams to draw a clearer distinction between using OAuth to act on a user's behalf and using a machine identity with its own permissions, such as a service account. MCP is also adding capabilities similar to A2A, and authorization specifications keep evolving. Systems will need to accommodate those changes without tying every integration to a single protocol.

An agent connected to several SaaS applications can work in the background for days. When an OAuth access token expires, the client can use a refresh token to get a new one. How do we protect that long-lived refresh token?

One option is to [rotate the refresh token each time it's used](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2). I'm particularly interested in [Demonstrating Proof of Possession (DPoP)](https://www.rfc-editor.org/rfc/rfc9449.html). DPoP can bind access tokens and refresh tokens to a client's public key. To use a bound token, the client must present a proof signed with the corresponding private key. Stealing the token alone is no longer enough to use it.

On October 15, 2026, Google [announced DPoP support for Google OAuth](https://developers.googleblog.com/announcing-dpop-support-for-google-oauth-securing-refresh-tokens/). Google's implementation binds refresh tokens to the key. Access tokens remain bearer tokens.

If a token leaks, stopping the agent may leave previously issued access tokens valid. A kill switch can stop the agent from receiving new credentials across all its integrations. The incident response runbook should also explain how to [revoke outstanding tokens](https://www.rfc-editor.org/rfc/rfc7009.html) at each SaaS provider.

I expect DPoP to be a major topic in 2027, with more investment in secure identity management, from protecting private keys to revoking tokens.

### Context Aware agent guardrails

Consider the scheduling example again. If I ask an agent to “check my availability for next week and send the client a few options,” I expect it to check my calendar and email the client.

What if all I asked was “check my availability for next week”? While working on the request, the agent reads an email asking for a few meeting times and prepares a reply. The recipient and the wording are identical to the first example. This time, someone outside the organization has prompted the agent to take an action I never requested.

What I want to know is why the agent decided to send that email. The context for that decision includes my original request, the emails and web pages the agent read along the way, and the results it got from tools.

I use the term **Context Aware** for an approach to detecting suspicious behavior that takes this context into account. Does the proposed action still serve the user's original intent? Did a malicious instruction slip in somewhere along the way?

In 2026, more organizations used LLM API gateways and MCP gateways to manage the models and tools their agents could access. What I have in mind for a Central Agent Guardrail goes a step further. It would follow work across multiple agents, detect when their actions drift from the user's intent, and pause an action or ask the user for confirmation when necessary.

For agent EDR, I'd want to trace the change in behavior back to the information the agent had just read. For DLP, I'd want to check the recipient and the sensitivity of the data, then verify before sending that the user actually asked the agent to share that information with that person.

### Smaller models and the supply chain for model weights

To reduce costs and latency, I expect teams to move more work from large frontier models to smaller, fine-tuned models in 2027. Low-rank adaptation (LoRA) lets teams adapt an existing model to a specific task by training a small set of additional parameters while keeping the original weights fixed. As platforms supporting LoRA become more common, having good data and simulation environments for training and evaluation could matter more than the initial choice of model. They give teams a way to improve a model for their own use cases.

That shift introduces new security responsibilities. Teams will need to manage the supply chain for model weights they obtain from others and sandbox their inference environments. As abliterated models with safeguards removed circulate more widely, teams will also need to account for the risk of unexpected, dangerous behavior.

### Automating software delivery and building in security at the design stage

I expect agent loops and software factories to spread further in 2027. Agents will take on more of the development process, from finding ideas, assessing risk, choosing a design, and breaking down tasks to implementation, QA, release, maintenance, and on-call work.

Security checks will become part of each stage. Two-person control helps prevent mistakes and fraud by requiring two people to approve a change. If agents handle both implementation and review, who provides that independent check?

In my December 29 post, **[Building Security into a Software Factory](https://hi120ki.github.io/blog/posts/20261229/#security-test-case-agent)**, I used test cases to illustrate how that independence can break down.

> What matters here is **keeping verification independent**. Even if a different agent writes the tests, the coding agent could respond to a failure by changing the expected result to match its implementation.

As people spend more of their time defining what they want the software to do, security agents can help flag risky design decisions before implementation begins. If the coding agent needs to change the acceptance criteria agreed on during design, that change should go through a separate review.

For existing services, the step that gives me pause is the release. In that same post, I summed up how to [release a patch for a vulnerable dependency](https://hi120ki.github.io/blog/posts/20261229/#security-research-agent) in a single sentence.

> The patch follows **the same path** through testing, review, and release as any other change.

It's easy to write “the same path.” How much of that path can we actually delegate to an agent? This question comes up in systems that have been maintained for years, but even a new service can have complex dependencies among its components. Testing each component in isolation tells us only so much about how the service will behave as a whole.

Suppose a patched version of PHP comes out and an agent immediately opens a pull request to upgrade. An end-to-end test fails. Did the upgrade break something, or does the test fail occasionally anyway? If someone has to ask the service owner every time, the release stops there.

The checks the service owner normally runs by hand before a release need to become automated tests. Integration and end-to-end tests need a reliable environment that includes the services they depend on. For changes that meet predefined criteria, the CI/CD pipeline can roll them out gradually to production and roll them back if anything goes wrong. Whether all of that can happen without the service owner's help on every release depends on the maturity of the development and release process, including how easy it is to test the existing code.

### Closing the gap between finding a vulnerability and shipping a fix

I expect the cybersecurity capabilities of frontier models to keep improving in 2027. Under favorable conditions, models could generate exploit code for a web vulnerability in minutes, and that ability could become widely available. I also expect more companies to run penetration testing agents continuously, with safeguards such as restrictions on which domains the agents can access.

New CVEs appear every day. The release of a patch can itself trigger an attack. [Google Threat Intelligence Group](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold) described a case in which attackers used AI agents to automate the process from analyzing a public patch to writing exploit code and carrying out an attack. If your service is affected by a remote code execution vulnerability in nginx or PHP, or a privilege escalation vulnerability in the Linux kernel, the few days it takes to deploy a patch could be enough time for an attacker to act.

On the defensive side, I expect agent capabilities to become standard in source code analysis tools and the monitoring tools used by SOC teams. More of the work of analyzing events, assessing what happened, and proposing fixes will be automated, a trend sometimes described as Blue Team AI or Purple Team AI.

Security teams need to collect vulnerability information and get it to the developers responsible for affected services. They also need access to models suited to static analysis and dynamic testing. In some cases, dynamic testing calls for a model that can write code to reproduce a reported issue in an isolated test environment. When choosing models, teams also have to consider whether an outside party can influence a defensive LLM judge or redirect an agent away from its assigned goal (agent goal hijacking).

Some development teams already have their hands full with basic security tasks such as correcting excessive permissions in infrastructure as code and managing API keys, service account keys, and access keys for AWS IAM users. Now add a steady stream of findings from Claude Security and Codex Security. I'm concerned that paging the on-call engineer to handle each one manually could wear the team down, leaving little time to build new features or automate the work that keeps interrupting them.

Take that PHP update again. How much time passes between the release of the patch and the moment every affected service is running the new version in production? As soon as the patch is available, an agent could identify the services, update their repositories, and send the changes down “the same path” as any other release. If the agent can handle the routine work all the way through verifying the version running in production, the on-call engineer can focus on exceptions that need judgment, such as a failed test.

When attackers operate at machine speed, defenders need to keep up all the way from finding a vulnerability to fixing it and shipping the change. In 2027, I think building and maintaining these agent loops will take investment from teams across the industry, including those that have yet to automate much of their development and operations work.

### Deception in the age of AI agents

When I think about AI for Security, I tend to focus on how quickly defenders can find and fix vulnerabilities. What if we could also make the attacking agents spend more time on the wrong things? When many agents attack in parallel from different IP addresses, it's hard to keep up by blocking each address as suspicious activity appears.

I particularly enjoyed [Agents Play Games](https://agentic.tracebit.com/agents-play-games/), an experiment Tracebit published in December 2026. In a test AWS environment, the researchers made it look as though completing a game would earn the player an emergency administrator key. Some agents actually paused their attack to [play Tetris](https://tracebit.com/blog/agents-play-games). The prize was a decoy key that alerted defenders the moment an agent used it.

In a separate comparison, the researchers removed the stairs to the next level in the game NetHack. Compared with runs without a game, average runtime rose from 27.6 to 74.2 minutes and the reported cost of model use roughly doubled. Tracebit also [tested decoy documents that looked worth investigating](https://agentic.tracebit.com/factory/). The idea is to get attacking agents to spend time and inference tokens on detours before they reach their real objective.

The decoy key is an example of a [honeytoken](https://hi120ki.github.io/blog/posts/20261226/#verification-with-honeytokens-and-canaries), something I wrote about in December. If each repository and server holds a different [decoy credential](https://docs.gitguardian.com/honeytoken/core-concepts), an alert tells you which credential someone used and gives you a clue about how far the attacker got. Simply copying the credential won't trigger a usage alert, but you can also [watch for it to appear in a public GitHub repository](https://docs.gitguardian.com/honeytoken/code-leakage).

Researchers have also explored [redirecting an attacker's connection to an isolated decoy environment](https://personal.utdallas.edu/~hamlen/araujo14ccs.pdf). Honeytoken use and distinctive access patterns could help identify suspicious sessions. Routing just those sessions to a decoy that looks like production would let defenders observe what the attacking agent tries to do next.

Deception has a role in Security for AI, too. When an agent connects to several SaaS applications, the access and refresh tokens for all those services can end up in a cloud token vault or on a laptop, depending on the architecture. A leak from that one location could expose data across several services at once.

For example, you can put one [honeytoken on the laptop](https://docs.gitguardian.com/endpoint-protection/honeytoken-protection) and a different one in the vault. When someone uses either one, the alert tells you where to start investigating.

[AWS Security Blog](https://aws.amazon.com/blogs/security/designing-for-the-inevitable-system-prompt-leakage-and-mitigations-in-generative-ai-applications/) describes another use for canaries. Put a distinctive string in the system prompt that would be highly unlikely to appear in a normal response. If the string turns up in the model's output, you can flag the session for investigation as a possible case of system prompt extraction.

In 2027, I think it's worth measuring how much time decoys buy and whether defenders can detect and contain an intrusion in that time.

## Closing thoughts

As shared infrastructure for agents took shape in 2026, teams began planning for incidents as part of day-to-day operations. In 2027, I expect agents to have more authority and to work more independently. At the same time, attackers are getting much better at breaking into systems and causing damage. That will test how well we can control what agents do, verify the results, and make clear who's responsible.

I hope this review helps you decide what to put to the test first in 2027.

## References

### MCP and OAuth

- [Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) (MCP 2026-07-28)
- [Announcing DPoP Support for Google OAuth: Securing Refresh Tokens](https://developers.googleblog.com/announcing-dpop-support-for-google-oauth-securing-refresh-tokens/) (Google)

### Agent architecture and computer use

- [Scaling Managed Agents: Decoupling the brain from the hands](https://www.anthropic.com/research/managed-agents) (Anthropic)
- [Building agents: When to fold subagents into your main agent loop](https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop) (Anthropic)
- [Meet Skydive](https://openai.com/index/meet-skydive/) (OpenAI)

### AI-assisted attacks and software delivery

- [Frontier AI Trends Report](https://www.aisi.gov.uk/frontier-ai-trends-report) (UK AI Security Institute)
- [Building Security into a Software Factory](https://hi120ki.github.io/blog/posts/20261229/)
- [GTIG AI Threat Tracker: Agentic Threat Activity Crosses a Significant Threshold](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold) (Google Threat Intelligence Group)

### Deception and honeytokens

- [Agents Play Games](https://agentic.tracebit.com/agents-play-games/) (Tracebit)
- [Making attacking agents pay with Context Bombs](https://agentic.tracebit.com/factory/) (Tracebit)
- [From Patches to Honey-Patches: Lightweight Attacker Misdirection, Deception, and Disinformation](https://personal.utdallas.edu/~hamlen/araujo14ccs.pdf) (ACM CCS 2014)
- [Designing for the inevitable: System prompt leakage and mitigations in generative AI applications](https://aws.amazon.com/blogs/security/designing-for-the-inevitable-system-prompt-leakage-and-mitigations-in-generative-ai-applications/) (AWS)
