---
title: Operator vs Foundation
description: "As AI agents take on more of software development and operations, where can security engineers contribute? I look at what to automate, what to study, and how to build expertise."
authors: [hi120ki]
tags: [AI, Security, Agent]
slug: posts/20261227
image: /img/2026-12-27/ogp.jpg
---

# Operator vs Foundation

In early 2026, people were talking about bringing Devin onto their teams as a junior engineer. Watching the latest AI agents work, I get the sense that on some tasks they can already write code faster and more accurately than a senior engineer. Teams are now experimenting with agent loops and approaches like the [Software Factory](https://factory.strongdm.ai/) to put agents to work across the entire process of building and running software.

<!-- truncate -->

**[→ 日本語版 / Japanese version](https://hi120ki.github.io/ja/blog/posts/20261227/)**

![Black-and-white drawing of cranes and workers building a multilevel structure beneath the words “Operator vs Foundation”](/img/2026-12-27/header.webp)

The idea is for people to decide what they want to build and where to take it, then hand that direction to agents for planning, implementation, testing, QA, deployment, release, and even the operational work that site reliability engineers (SREs) have traditionally handled. With today's frontier models, I think we can already automate implementation, testing, and QA if we give the agents a clear goal and enough context from design docs and meeting notes to understand why we chose that direction.

I expect that trend to accelerate in 2027, with far fewer people doing the hands-on work at each step. More of us will kick off the process and monitor its progress, or work outside it to set standards and build the platforms it runs on.

## Operator and Foundation

By the middle of 2027, I expect agents to be good enough at planning that they can start with a broad goal, work out which problems to tackle, and test hypotheses. As that happens, I think two broad roles will emerge in software development and operations, both at companies that build and run their own services and at systems integrators that build software for clients. I'll call these roles Operator and Foundation, based on how each contributes to the business.

**Operators** turn customer feedback, market research, and A/B test results into requirements. They run the development cycle from product design and architecture through implementation, review, QA, deployment, release, and monitoring in production. The goal is to delegate enough of that work to AI agents that a smaller team can build and operate more software.

**Foundation** is the role of the people who provide the cloud environments where services run, the CI/CD systems that deliver them, and the platforms where AI agents work. I use the term broadly enough to include other functions that support the business, such as security, risk management, compliance, legal, privacy policy, and back-office operations.

One person can play both roles. When an SRE rolls out a feature to a small group of users and watches error rates and latency to decide whether to expand the rollout, they're acting as an Operator. When the same SRE takes what they learned and builds gradual rollouts and rollbacks into the CI/CD system that every team uses, they're doing Foundation work.

Agents will take on Foundation work too. Given how good they already are at writing code, though, I expect these two career paths to emerge first in software engineering. Operators will hand off more of development and operations to agents, and Foundation teams will build the platforms that let them run those loops faster.

I work as an AI security engineer, which puts me on the Foundation side. I'm still working through how I can best support Operators and where I can contribute the most. Part of the reason I'm writing this is to get a clearer picture of my own career and the kind of work I expect it to involve.

## The expertise and leadership Operators will need

I expect backend, frontend, mobile, and QA engineers, along with SREs and the machine learning engineers who work on A/B testing, to move closer to the business decisions behind a product. For instance, engineers might take the company's strategy and its view of where it can win, decide what to build and in what order, and turn that into a working proof of concept. Project and product managers have traditionally done much of that planning.

Engineers can rework that prototype as many times as it takes to get it ready for release, then use A/B tests and user feedback to keep improving it. I imagine this will feel a lot like running benchmarks over and over to improve a machine learning model. We'll be able to run several experiments in parallel, measure what each change actually accomplished, and use the results to decide what to try next.

The knowledge Operators bring to that process will vary. Experience building and running large systems matters when a service needs to scale. An engineer working on a regulated component needs to understand the relevant laws, and someone who's been through an audit can use that experience to judge what the team needs to cover from the outset.

Software is complex enough that there's a limit to how much any one person can cover across mobile, frontend, backend, infrastructure, and QA. We'll still work with people who have different specialties, and someone will need to set a direction and commit to it. I expect teams to place a high value on Operators who can draw on deep knowledge and experience to make those calls and lead the work.

## Foundation teams will need to move at machine speed

I think many engineers who have built careers around a specialty will have to rethink where they're headed. How will that play out for people in Foundation roles, including those of us in security? We've always had to decide how far the business can expand given the risks and regulatory requirements, where to draw security and compliance boundaries, who can do what, and when to make exceptions.

When Operators can build and refine prototype after prototype and run several experiments in production at once, stopping each loop to wait for a decision from a Foundation team becomes a serious business risk. That puts pressure on Foundation teams to move at machine speed too. An infrastructure team, for example, will need to provide a platform that scales with each service and offers shared components that keep the operational work per service low.

In security, we have another reason to move quickly. [Attackers are using AI agents to move at machine speed too](https://aws.amazon.com/jp/blogs/news/how-to-detect-and-defend-against-artex-ai-agent-activity-in-your-aws-environment/). An agent loop that shortens the time from implementation to release can also carry a vulnerable component into production before anyone notices it. An attack could come almost as soon as the release goes live.

Even if we haven't touched a service's code in months, someone may discover a vulnerability in a library or operating system it uses. An agent could open a pull request with a fix in minutes, but if review, testing, and deployment take days, the vulnerability remains in production for all that time.

I'd like to see routine patching and infrastructure updates go through the same gradual rollout and rollback process as the SRE example above. To keep both software and the platforms it runs on secure at machine speed, I think we should invest in building security capabilities directly into the agent platform that runs the development loop.

While gathering requirements, for example, we can check whether a proposal conflicts with a regulation or risks repeating an incident that took a service down. During implementation, we can run static application security testing (SAST), review the source code with tools like Claude Security and Codex Security, and run the modified workload in an isolated development environment for dynamic testing. We can fix the problems we find and run another set of security checks at release time.

Today a developer might reach out to a security engineer to ask for a risk assessment or a code review. Once those checks run as part of everyday development, I think we could aim to bring the number of times a security engineer has to step in for routine checks all the way down to zero.

People will still need to discuss and decide where to draw boundaries, who gets permission to do what, and how far exceptions can go. It'll be increasingly important for security engineers to bring their technical expertise to those discussions. If team after team asks for the same exception, though, I'd want to know why we're still treating it as one.

Suppose several teams want their AI agents to read production logs while investigating outages. When we ask what they actually need to see, we might learn that a handful of fields containing no personal information would suffice. If we agree in advance on which fields agents can read for each service, the platform can make access decisions automatically. We can revisit the decision when a team needs a field that falls outside those permissions.

## Will security engineers have less work to do?

I expect security engineers to spend less time reviewing individual changes and assessing risks case by case. At the same time, the more work agents take on, the more software each Operator can develop and run. Every new service or feature can raise a question about where to draw a boundary or whether a particular exception is justified.

What we consider good security practice also changes over time. When I think back to building web applications in PHP, the first three vulnerabilities that come to mind are cross-site scripting (XSS), SQL injection, and cross-site request forgery (CSRF). As we change languages, frameworks, and architectures, we also have to consider problems such as server-side template injection (SSTI), CSS injection, and prototype pollution.

Some protections have become part of the tools we use every day. Frameworks that escape HTML by default when rendering templates and object-relational mappers that bind SQL parameters automatically can reduce the risk of XSS and SQL injection without requiring developers to implement those protections each time. The `SameSite` cookie attribute also lets us restrict when browsers send cookies with cross-site requests, which can help mitigate CSRF.

A more recent example is agent identity. If we want an AI agent to take a service all the way from development through operations, we need to decide what identity it should have and which resources it should be allowed to access. Both the technology we use and the way we develop software change what we need to check and how to check it.

Security engineers need to keep up with current practices and develop their own where the business has specific requirements. Once we turn a practice into a repeatable check or fix and build it into the development loop, every Operator benefits. That's what I find so appealing about Foundation work. I can help secure services I've never worked on directly.

## Letting go of security work

So far I've focused on incorporating security into the software development loop. Security teams have plenty of other work that lends itself to a loop of its own, from fixing issues flagged by cloud security tools and detecting suspicious access with a Decision API to using an LLM to analyze traffic flagged by a web application firewall (WAF) and triaging security alerts. We also manage vendors and the SaaS services we subscribe to.

Building our own agent loops for this work feels a lot like taking stock of what we do. When an alert comes in, what information do we look at, what convinces us it's a false positive, and when do we escalate it? Once we make those decisions explicit, we can use past alerts to evaluate how well an agent handles them.

With a way to measure performance, we can keep experimenting to see whether we can process alerts faster, improve accuracy, or extend the approach to other types of alerts. Each time a better model comes along, we can run the same evaluation to find out what else we can hand over. That's how I think we'll gradually let go of work we've been doing ourselves.

There's a limit to what that evaluation can tell us. However good the agent gets at triage, the set of past alerts tells us nothing about incidents that never triggered an alert. If we first learned about an incident from a user, for example, I'd want to go back through the logs in chronological order to see what we could have spotted before the user contacted us, and when.

We could use logs from the incident and from periods of normal activity to measure how long detection takes and how often we raise false alarms. Then we could repeat that evaluation under the same conditions every time we changed the detection logic. That's one of the roles I see for security researchers. They ask what our current systems miss, investigate those gaps, and run experiments. When they find a better way to measure how well we detect an incident, they make that evaluation part of the loop.

## How will we build expertise?

As I was writing this, it occurred to me that reviewing individual changes and triaging alerts are also good ways to learn security engineering on the job. If we keep handing off that work, where will people entering the field get that experience? I don't have a good answer yet.

If I were a junior engineer today, though, I'd put several AI agents to work in parallel and try out all the ideas I've been curious about. Take alert triage again. I'd use the same dataset to compare how accurately an agent makes decisions when it sees only the alert, when it also has the recent deployment history, and when it has information about the service's architecture as well.

By splitting those experiments among agents, I think we could sometimes get through a first round of work in a day or two, including building the dataset, running the benchmarks, and evaluating the results. Doing all that alone might have taken months. What interests me most is what happens next. Suppose overall accuracy improves, but the agent now dismisses one important alert it used to escalate. Why did more context lead it to make a worse decision on that particular case?

As you become more senior, more decisions compete for your attention, and it gets harder to set aside a block of time for a single case like that. If I had that time as a junior engineer, I'd spend it digging into that one alert. I'd come up with my own hypotheses and run experiments with agents until the results were reliable enough for everyday use. Seeing the work through to the point where the whole team could use what I'd learned in daily triage would be valuable experience in itself.

## Closing thoughts

If we assume that AI will eventually take over most routine work, I think the ability to handle uncertainty, come up with new ideas, and keep refining them will matter a great deal from 2027 onward. In a Foundation role, I especially want to anticipate what Operators will try to delegate as agents get more capable, then follow through and build what they'll need in time for them to use it.

Think back to the agents investigating outages. If we wait for an Operator to ask about production logs before we start discussing access, their work stalls while we decide. As a security engineer on the Foundation side, my priority for 2027 is to bring what I learn from research, experiments, implementation, and conversations with others into our development and security loops as quickly as I can. I want to help the rest of the organization work this way too.

## References

### Software factories and development platforms

- [The Five Levels: from Spicy Autocomplete to the Dark Factory](https://www.danshapiro.com/blog/2026/01/the-five-levels-from-spicy-autocomplete-to-the-software-factory/) (Dan Shapiro)
- [Software Factories And The Agentic Moment](https://factory.strongdm.ai/) (StrongDM)
- [Beyond the Software Factory: Ubie's in-house cloud agent platform for the whole company](https://zenn.dev/ubie_dev/articles/45501469c9c044) (in Japanese)
- [On the term “software factory” and practical techniques for working with agents](https://x.com/poteto/status/2130046873268334977) (lauren, @poteto)
- [Our PRs doubled every 45 days. Here's how code review kept up.](https://claude.dev/blog/our-prs-doubled-every-45-days/) (Anthropic)

### Engineering roles and careers

- [How far should engineers reach across roles?](https://speakerdeck.com/upsider_tech/enjinia-ha-doko-made-ekkyou-surubeki-ka-take) (UPSIDER, in Japanese)
- [Stack Overflow Developer Survey 2026 – Tasks delegated to AI agents](https://survey.stackoverflow.co/2026/knowledge/data/know-agent-delegate)
- [2026 ISC2 Cybersecurity Workforce Study](https://www.isc2.org/Insights/2026/12/2026-ISC2-Cybersecurity-Workforce-Study)

### Automating and evaluating security work

- [How to detect and defend against ARTEX AI agent activity in your AWS environment](https://aws.amazon.com/jp/blogs/news/how-to-detect-and-defend-against-artex-ai-agent-activity-in-your-aws-environment/) (AWS, in Japanese)
- [Building a Security Factory to automate vulnerability remediation](https://zenn.dev/ubie_dev/articles/38c9bbda6bac75) (Ubie, in Japanese)
- [Introducing Autonomous WAF: the attack is in the pattern](https://blog.cloudflare.com/autonomous-waf/) (Cloudflare)
- [Booz Allen Cyber Defense Index](https://www.boozallen.com/insights/cyber/cyber-defense-index.html)
