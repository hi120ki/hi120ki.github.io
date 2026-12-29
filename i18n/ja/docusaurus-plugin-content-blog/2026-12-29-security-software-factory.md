---
title: ソフトウェアファクトリーにセキュリティ機能を組み込む
description: "AIエージェントに開発を任せるとき、変更のたびにセキュリティ要件をどう検証し、本番で得た知見を次の実装やテストにどう生かすかを考えます。"
authors: [hi120ki]
tags: [AI, Security, Agent]
slug: posts/20261229
image: /img/2026-12-29/ogp.png
---

# ソフトウェアファクトリーにセキュリティ機能を組み込む

LLMの実装能力および自走力が上がったことで開発プロセス全体をAIエージェントに任せようという、ソフトウェアファクトリーやエージェントループと呼ばれる取り組みが進んでいます。Metaは[コードレビューの自動化に関する論文](https://arxiv.org/html/2605.30208v2#S2.F1)で開発者1人あたりの月間コード変更件数が前年比で51%増え、その増加分の80%以上がAIエージェントの支援によるものだったと報告しています。このようなLLMによるコード生成の波に対して人力でのセキュリティレビューが追いつくことはますます困難になります。

<!-- truncate -->

**[→ English version](https://hi120ki.github.io/blog/posts/20261229/)**

![左に「Building Security into a Software Factory」、右に開発の各工程とセキュリティ機能のつながりを示す図](/img/2026-12-29/header.webp)

import factory from "@site/static/img/2026-12-29/software-factory.webp";
import factorySecurity from "@site/static/img/2026-12-29/software-factory-security.webp";

このなかで変更のたびにセキュリティ要件を満たしているかを自動で検証し本番で得た知見を次の開発に生かせる仕組みをどのように作り、ソフトウェアの安全性をどう保っていけばよいでしょうか。

今回は開発プロセス全体をAIエージェントに委任するソフトウェアファクトリーの仕組みの各工程の上に自動化されたセキュリティ機能を組み込むことで、安全性を保つことができないか考えていきたいと思います。

## ソフトウェアファクトリーを構成するステップ

この記事では開発する機能の選定から実装、リリース、本番での効果検証までをAIエージェントで自動化する仕組みをソフトウェアファクトリーと呼びます。

<p className="text--center">
  <a href={factory} title="図を拡大して見る">
    <img src={factory} alt="ソフトウェアファクトリーの開発工程。テストとレビューの結果を実装に戻し、本番での分析結果を次のIssueの優先順位に反映する" width="408" height="668" style={{ height: "auto" }} />
  </a>
</p>

図にはテストやレビューの結果をもとに実装を修正する小さなループと、リリース後の反応を見て次の開発内容を決める大きなループがあります。

| 工程                                    | 主な作業                                                            |
| --------------------------------------- | ------------------------------------------------------------------- |
| Business Planning / Customer Feedback   | 事業計画や顧客からのフィードバックをもとに課題を整理する            |
| Issue Intake / Prioritization           | 機能の追加や改善、不具合の修正をIssueにまとめ、優先順位を付ける     |
| Requirements / Specifications           | 機能の仕様とテストやレビューの合格条件を決める                      |
| Implementation Planning                 | 既存の設計やコードを確認し、変更箇所と実装手順を決める              |
| Implementation                          | 計画に沿って実装し、テストやレビューの結果をもとに修正する          |
| Testing / QA                            | 仕様どおりに動くか、既存の機能に影響がないかを確認する              |
| Code Review / Approval                  | 変更内容とテスト結果を確認し、マージしてよいかを判断する            |
| Release / Deployment                    | 承認された変更を本番環境にデプロイし、機能を公開する                |
| Production Monitoring / Impact Analysis | 本番での影響と効果を確認し、次のIssueの作成や優先順位付けに反映する |

このループによってソフトウェアへの様々な更新が進んでいきます。一方でこのままだとセキュリティを担保する仕組みはなく、LLMの出力に大幅に品質が左右されてしまいます。

またここではシークレットや権限の管理・リリース時の承認・依存ライブラリの更新やサプライチェーン対策といった[基本的なセキュリティ対策](https://csrc.nist.gov/pubs/sp/800/218/final)をすでに行っていたとしても、生成されたコードに含まれる複雑な脆弱性・ロジック脆弱性などを見つけ出したり、あるいは類似の事例を今後も検出するための仕組みは整っていません。

## ソフトウェアファクトリーに組み込むセキュリティ機能

もちろん従来の[DevSecOps](https://owasp.org/projects/devsecops-guideline)であってもソースコードの静的解析（SAST）や依存ライブラリの分析（SCA）により安全性の向上が図られてきましたが、人間によるセキュリティレビューが追いつけないほど開発スピードが上がったことを前提にセキュリティ機能をエージェント化して埋め込む必要が出てきます。

そのなかでも特にエージェントに任せたいのは単純な脆弱性の発見ではなく、開発のコンテキストを踏まえた洞察の提供です。例えば新しい機能の仕様を読んでどのような悪用が考えられるかを整理したり、過去のインシデントと同じ問題が別のサービスでも起こり得るかを調べたりします。こうした作業はサービス固有の仕様や設計を理解する必要があり、これまでセキュリティエンジニアが個別に対応することが多く、自動化は困難でした。しかしLLMを使うことで仕様書やコードを過去の調査記録と照らし合わせ、今回の変更に必要なテストケースを作るところまで自動化できるようになってきたため、これらを積極的に組み込むことが推奨されます。

<p className="text--center">
  <a href={factorySecurity} title="図を拡大して見る">
    <img src={factorySecurity} alt="開発の各工程にセキュリティ機能を組み込み、インシデント対応で得た知見をIssue、実装用のスキル、ナレッジベースに戻す構成" width="782" height="772" style={{ height: "auto" }} />
  </a>
</p>

図では各工程でどのような情報を受け取り、何を判断してどこに結果を渡すかが分かるように役割ごとに8つのAgentを描いています。

### Security Policies & Standards

同じ会社の中でも提供しているサービスや扱うデータによって適用される法令や監査要件は異なります。図の一番上にあるSecurity Policies & Standardsでは組織共通のセキュリティ基準と事業ごとに守るべきルールを一元管理します。

エージェントごとにルールを書いていると設計レビューでは新しい基準を使っているのにテストでは古い基準のまま、といったことが起こり得ます。各工程のエージェントが同じ場所から対象のサービスに適用されるルールを参照できるようにし、機械的に判定できる条件はテストやリリース時のチェックにも組み込みます。

### Security Research Agent

自分たちがコードを変更していなくても、利用しているライブラリの脆弱性が公開されたりサプライチェーン攻撃が報告されたりすれば、自分たちのサービスへの影響を調べる必要があります。

Security Research AgentはCVEなどの公開情報と各サービスで使っているライブラリのバージョンや設定を照らし合わせます。影響を受けるサービスごとに対応の優先度とその理由をIssueにまとめ、修正版が公開されていればライブラリを更新するパッチを作成します。パッチは通常の開発と同じ流れでテストやレビューを経てリリースします。

### Threat Modeling Agent

新しい機能の要件を決める際に、どのような使われ方をするとユーザーや事業に被害が出るかを考えます。

例えば顧客ごとにデータを管理するサービスでは、IDで指定されたデータに対する認可が抜けて他の顧客のデータまで参照できてしまう[IDOR](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)を防ぐ必要があります。キャンペーンであれば特典を二重に受け取れないか、チャージ機能であれば他人の支払い手段を使って自分の残高を増やせないかといった、サービスの仕様に依存する悪用シナリオもあります。

こうしたシナリオをもとに「誰にどの条件で何を許可するか」を仕様に明記します。想定したシナリオは後の設計レビューやセキュリティテストでも利用します。

### Security Architecture Review Agent

複数のサービスが関わる機能では特に各チームが「このチェックは相手のサービスで済んでいるはず」と考えているとどこにもチェックが入らないことがあります。そこで脅威モデリングで挙げた悪用シナリオごとにどのサービスにどのような対策を実装するかを決めます。

Webアプリケーションに共通するセキュリティ対策もレビューの対象です。例えばXSS対策では出力先に応じてどのエスケープ処理を使うか、SQLインジェクション対策ではORMを通じて発行するSQLに入力値をパラメータとして渡しているかを確認します。レート制限やセキュリティヘッダーをどこで設定するかもここで決めます。

こうして決めた対策をあらかじめ実装計画に含めておくことで、エージェントによる実装の中でそれらが自然と組み込まれます。

### Secure Coding Skills

同じセキュリティ要件であっても使っている言語やフレームワークや社内で用意している共通ライブラリによって実装方法は変わります。実装を担当するエージェントがコードを書くときに参照できるように、どのような場面でどの設定や実装をすれば安全であるかスキルで伝えます。

そして特にレビューで何度も同じ指摘をしている場合や、インシデントをきっかけに実装方法を見直した場合はこのスキルを更新します。次に似た機能を実装するときには最初から対策を含んだコードを生成してもらうためです。

### Security Test Case Agent

出来上がったコードをもとにテストを作ると実装時に見落としたケースがテストからも抜けてしまうことがあります。また同一セッションでテストケースを作成すると実装した内容にテストケースの内容が引っ張られ、意味のないテストケースのみが生成されてしまう懸念もあります。そこで脅威モデリングで挙げた悪用シナリオと設計レビューで決めた対策、過去のインシデントをもとにテストケースを作成します。

前提条件や操作手順とあわせて何をもって対策が機能したと判断するかを決めておく、例えば更新を拒否するケースであればエラーが返ることに加えて保存されているデータが変わっていないことまで確認し、問題が見つかったケースは修正後も同じ条件で検証できるように回帰テストに加えます。

ここで気をつけたいのが検証の独立性です。テストを作るエージェントを分けても実装を担当するエージェントが合格条件を自由に変更できるとテストに失敗したときに期待値を今の実装に合わせて書き換えてしまう可能性があります。

セキュリティ要件やテストの合格条件は実装から独立して管理し変更する際は別途レビューを受けるようにすることがこの場合に有効でしょう。([検証用のシナリオをコードベースの外で管理する](https://factory.strongdm.ai/))

### Source Code Scanning Agent

ここではLLMを使ってリポジトリ内のソースコードを静的に解析し脆弱性がないかを確認する役割を想定しています。変更した関数の呼び出し元や共通処理も含めてコードを読み設計時に決めた対策が実装されているか過去に問題になった実装が他の箇所にも残っていないかを確認します。

コードを読んで気になった箇所が実際のサービスでも問題になるかは設定や利用方法によって変わります。どのコードを見て何を懸念したのか実際の動作で確認が必要な点は何かを整理してテストとコードレビューの両方に渡します。ここではClaude SecurityやCodex Securityといった製品が利用可能です。

### Red Team Agent

一般的な[レッドチーム演習](https://csrc.nist.gov/glossary/term/red_team_exercise)では実際の攻撃を想定して組織やシステムの防御能力を総合的に評価します。この記事では複数のサービスをまたぐ一連の操作を通してセキュリティ要件が守られているかを検証する役割に絞ってRed Team Agentと呼んでいます。

例えば会員登録の処理は別のリポジトリで管理され本人確認には外部サービスを使っているとします。このとき「本人確認が終わるまでは一部の機能を利用できない」という制約が守られているかを開発対象のリポジトリだけで判断するのは難しいと思います。

そこで本番に近い構成のテスト環境を用意し、許可された範囲でテストユーザーとして会員登録から利用開始までの流れを確認します。ソースコードも参考にしながらサービス間の連携によって想定外の操作が可能になっていないかを検証し結果をテストやコードレビューにフィードバックします。

すでにAIエージェントのフレームワークである[ARTEXが実際のサイバー攻撃に悪用された事例](https://www.microsoft.com/en-us/security/blog/2026/11/25/what-defenders-need-to-know-artex-agentic-ai-framework-threat-actors-abuse/)も報告されています。サービスを提供する側でも変更を重ねる中でこうした検証を継続できるようにしておきたいところです。

AnthropicはClaudeのCyber Verification Programに[Red Team Access](https://www.anthropic.com/news/cyber-verification-program)というアクセス区分を設けています。OpenAIでは専用モデルへのアクセス区分である[Daybreak Red](https://openai.com/daybreak/)があったりGoogleの[Fairwind Program](https://deepmind.google/fairwind-program/)もあり、許可された範囲内でセキュリティ検証を実施できます。

### Security Release Gate

必要な承認が揃っているか、対象の成果物が検証済みかはエージェントの外側で機械的に判定しつつ変更の影響範囲を調べたり検証結果を整理したりする作業にはLLMを利用して安全にリリースできるか判別するためのゲートを用います。これにより条件を満たさない限りマージやデプロイができないようにCI/CDで強制したり、あるいはコードレビューで[低リスクの変更に限って自動承認する](https://arxiv.org/abs/2605.30208)という変更の影響範囲に応じて必要なセキュリティテストやソースコードのスキャン、Red Team Agentによる検証をあらかじめ決めておき、すべての条件を満たした変更を自動承認の対象にすることで、今現在のレビューの負荷を減らす取り組みも可能です。

しかし一方で自動承認について例えば料金の計算方法を変える場合はたとえ1行の変更でも事業やサービスの仕様に詳しい人にレビューをしてもらう・影響の大きい変更やリスクを判断できない変更・コンプライアンスや監査の要件で人間のレビューが必須のものに関しては自動承認の対象から外すことが必要です。

そのうえでデプロイ時には[成果物の署名やビルドの記録を検証](https://slsa.dev/spec/v1.2/verifying-artifacts)し承認された変更から作られたものかを確認することで品質チェックやセキュリティテストに合格したもののみがリリースできるようコントロールすることが求められます。

### Security Monitoring Agent

リリース後は本番環境でどのようなリクエストがあり、どの処理でエラーが発生しているかを監視します。サービス全体のエラー率に変化がなくても特定の機能に普段とは異なるリクエストが集中していることがあります。

こうした変化が見られたときは直近のリリース内容や普段の利用状況と照らし合わせて影響を調べます。セキュリティインシデントの疑いがあれば、いつからどの機能でどのような変化があったかを関連するログとともにIncident Response Agentに引き継ぎます。

### Incident Response Agent

監視で検知した事象をもとに何が起きたのか、どのユーザーやデータに影響があったのかを調査します。対応する人が判断できるように、ログや変更履歴から確認できた事実とまだ分かっていないことを分けて整理します。

原因が分かったら必要な修正をIssueにして開発のループに戻します。ここで考えておきたいのがなぜその実装になったのか、なぜリリース前に気づけなかったのかという点です。実装方法に関する改善はSecure Coding Skillsに、発生条件やこれまでの検証で見落としていた点はSecurity Knowledge Baseに反映することで再発防止につなげることができます。

### Security Knowledge Base

あるチームがインシデントを経験して再発防止策を取っても同じ事業領域で似た機能を開発している別のチームがその経緯を知っているとは限りません。そこで、どのような機能で何が起きたか・どういう条件が揃うと問題になるか・どうすれば検知できたかをチームをまたいで参照できる形で残します。

図ではここからテストケースの作成・ソースコードのスキャン・Red Team Agentによる検証に矢印を引いています。過去の事例からそれぞれの工程で確認する項目を増やしていくためです。

こうしたフィードバックループでは調査結果に誤りがあると複数のサービスの実装やテストに影響が広がります。特に本番のログや外部からの報告には第三者が書いた内容も含まれます。[外部からの入力をエージェントへの指示と区別](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)しログに含まれる文章をそのままスキルに取り込まないようにします。

スキルやナレッジベースもコードと同様にバージョン管理し、更新時には根拠となった調査記録と変更内容をあわせてレビューします。更新したスキルで生成したコードが既存のセキュリティ要件を満たすかを確認してから他のチームにも展開します。

## まとめ

これからのエージェントが当たり前になった世界でセキュリティエンジニアとして時間を使うべきなのは、セキュリティを担保する仕組みを作り上げマシンスピードの開発プロセス・マシンスピードの攻撃への対応・マシンスピードでの修正を実現できるよう技術投資と知識の反映を進め、自分がレビューに参加しなくても防げるようにすることです。

日々繰り返す確認をエージェントに任せることで人間はエージェントループを設計する側に回れます。事業やサービスへの理解をもとに新しいリスクに気づいたらどの工程でどう防ぐかを考え、今回の図にエージェントや矢印を足していくことになります。開発のスピードを上げながらソフトウェアの安全性も高めていくためにこうした改善を支える開発基盤に投資することが今後のセキュリティ組織およびセキュリティエンジニアの主戦場になるでしょう。

## 参考文献

### Software Factoryと開発基盤

- [Operator vs Foundation](https://hi120ki.github.io/ja/blog/posts/20261227/)
- [Software Factories And The Agentic Moment](https://factory.strongdm.ai/)（StrongDM）
- [Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/)（OpenAI）
- [Symphony](https://github.com/openai/symphony)（OpenAI）
- [Minions: Stripe’s one-shot, end-to-end coding agents—Part 2](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2)
- [How we built a software factory to drive Astro’s GitHub issue count to zero](https://blog.cloudflare.com/astro-issue-triage/)（Cloudflare）
- [Running a Software Factory Efficiently at Uber Scale](https://www.uber.com/us/en/blog/efficient-software-factory/)
- [Software Factoryの先へ：全社の仕事をAI-NativeにするUbieの内製クラウドエージェント基盤](https://zenn.dev/ubie_dev/articles/45501469c9c044)

### DevSecOpsとセキュリティ要件

- [Secure Software Development Framework (SSDF) Version 1.1](https://csrc.nist.gov/pubs/sp/800/218/final)（NIST SP 800-218）
- [OWASP DevSecOps Guideline](https://owasp.org/projects/devsecops-guideline)
- [OWASP Application Security Verification Standard](https://asvs.owasp.org/)
- [Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)（OWASP）

### レッドチーム演習とサービスをまたぐセキュリティ検証

- [Red Team Exercise](https://csrc.nist.gov/glossary/term/red_team_exercise)（NIST）
- [What defenders need to know about ARTEX, the agentic AI framework threat actors abuse](https://www.microsoft.com/en-us/security/blog/2026/11/25/what-defenders-need-to-know-artex-agentic-ai-framework-threat-actors-abuse/)（Microsoft）
- [Expanding the Cyber Verification Program](https://www.anthropic.com/news/cyber-verification-program)（Anthropic）
- [OpenAI Daybreak](https://openai.com/daybreak/)
- [The Fairwind Program: Gemini Cyber Models for Defenders](https://deepmind.google/fairwind-program/)（Google DeepMind）

### コードレビューとリリースの自動化

- [Automating Low-Risk Code Review at Meta: RADAR, Risk Calibration, and Review Efficiency](https://arxiv.org/abs/2605.30208)
- [How Anthropic secures its AI-native software development lifecycle](https://claude.com/resources/articles/how-anthropic-secures-its-ai-native-software-development-lifecycle)
- [Build: Verifying artifacts](https://slsa.dev/spec/v1.2/verifying-artifacts)（SLSA）

### インシデント対応とフィードバックループ

- [Incident Response Recommendations and Considerations for Cybersecurity Risk Management](https://csrc.nist.gov/pubs/sp/800/61/r3/final)（NIST SP 800-61 Rev. 3）
- [Postmortem Culture: Learning from Failure](https://sre.google/sre-book/postmortem-culture/)（Google）
- [LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)（OWASP）
