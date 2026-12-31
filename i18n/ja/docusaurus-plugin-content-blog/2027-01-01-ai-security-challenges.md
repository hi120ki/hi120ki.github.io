---
title: 2027年のAI Securityの挑戦
description: "AIエージェントをどう守り、AIを使った攻撃にどう備えるか。2026年を振り返り、認証・認可、ガードレール、開発とリリースの自動化、デセプション技術など、2027年に注目する7つの動きを整理します。"
authors: [hi120ki]
tags: [AI, Security, Agent, LLM, MCP, OAuth]
slug: posts/20270101
image: /img/2027-01-01/ogp.jpg
---

# 2027年のAI Securityの挑戦

2026年はAIエージェントのセキュリティが個別の実験的な工夫から共通基盤の設計と運用へ移った1年でした。私は1月に[2026年のAI Securityの挑戦](https://hi120ki.github.io/ja/blog/posts/20260103/)を書き、半年後の7月に[2026年後半のAI Securityでやるべきこと](https://hi120ki.github.io/ja/blog/posts/20260701/)で優先順位を整理していたものの、特に秋以降OpenClawから始まり消費者へ普及が進んでいるMuseのようなパーソナルエージェントの台頭・AI支援の攻撃の激化であったりと様々な変化が起きています。

<!-- truncate -->

**[→ English version](https://hi120ki.github.io/blog/posts/20270101/)**

![大きく巻いた角のある羊を描いた水墨画と「AI Security Challenges in 2027」の文字](/img/2027-01-01/header.webp)

この中でSecurity for AIに関しては「より攻撃対象として価値が高まったAIをどう守るか」、AI for Securityに関しては「AI支援の攻撃の激化をどう生き延び、耐える仕組みを作るか」に段々と重点が置かれ始めています。この変化を掴み2027年に正しくAI Securityに投資を行うための道しるべとして、この記事で2026年を振り返ってAI Securityの宿題を見つけ、それを出発点に2027年の展望を整理していきます。

## 2026年のAI Securityを振り返る

1月の記事で私が特に注目していた投資先の一つがAgent Platformでした。複数のエージェントが同じ基盤の上で動くようになれば、認証・認可やログの取得、ガードレールの実装を共通化できると考えていたためです。

### エージェントを動かす共通基盤

5月の記事（[AIセキュリティエンジニアが1年で得た4つの洞察](https://hi120ki.github.io/ja/blog/posts/20260524/)）でも書いた通り、AIエージェントの構成要素は入力・出力・ツール・システムプロンプトの4つに整理できます。実際にこの1年で、エージェントがツールを呼び出す際の認可やコードを実行する環境の隔離を共通の仕組みで扱えるようになってきました。

#### Okta XAAとMCPのCIMD移行

特に年初の想定よりも早く進んだのが認証・認可の標準化です。

[Okta Cross App Access](https://www.okta.com/solutions/cross-app-access/)（XAA）は2026年前半に本番投入可能な段階に達しました。XAAはIETFで標準化が進むOAuth拡張「[Identity Assertion JWT Authorization Grant（ID-JAG）](https://datatracker.ietf.org/doc/draft-ietf-oauth-identity-assertion-authz-grant/)」をベースにしたオープンプロトコルです。企業内のIdPであるOktaがアプリ間の認可を仲介し、トークン交換を行います。Anthropicが[Claude EnterpriseでXAAを採用](https://claude.com/blog/enterprise-managed-auth)し、複数のSaaSも対応を開始しました。これにより[Enterprise Managed Authorization](https://blog.modelcontextprotocol.io/posts/enterprise-managed-auth/)（管理者がIdP側で認可を一元管理し、ユーザーが毎回OAuth同意画面を踏まずに連携できる仕組み）が一般的になりつつあります。

もう一つの前進はMCP（Model Context Protocol、エージェントと外部ツールやデータソースを接続する標準プロトコル）のクライアント登録方式の移行です。従来のMCP仕様で使われていたDCR（Dynamic Client Registration）では事前の管理者承認なしに任意のクライアントを動的に登録できました。そのため認可側でクライアントを統制しにくいという欠陥がありました。2026年7月の[MCP仕様改定（`2026-07-28`）](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)でDCRが正式に非推奨となり、クライアントが公開するメタデータURLで管理するCIMD（Client ID Metadata Documents）への移行が明確化されました。Claude.aiの接続も2026年11月にDCRからCIMDへ移行しています。

これにより「誰でもクライアントを発行できる状態」から「認可側が許可リストで管理できる状態」へ道筋がつきました。ただしエコシステム全体でのCIMD普及率には未確認の部分が残るため、DCRに依存する既存連携の置き換えと新規利用の禁止は今後も継続が必要です。

#### Agent Sandboxの標準化とマネージドサービスの登場

2月の記事（[Agent Platformに必要なセキュリティ対策まとめ](https://hi120ki.github.io/ja/blog/posts/20260223/)）でも書いた通り、ファイルシステム・シェル・ネットワークへのアクセスを前提とするエージェントには隔離基盤が欠かせません。2026年は「通常のコンテナはエージェント型ワークロードの隔離境界として不十分である」という合意が形成された年でした。

隔離技術はFirecrackerに代表されるmicroVM、syscallレベルで隔離するgVisor、軽量なV8 Isolatesの3系統に収斂しました。[E2B](https://e2b.dev/)や[Daytona](https://www.daytona.io/)などの専業ベンダーに加えてCloud Runや[GKEのSandbox](https://cloud.google.com/blog/ja/products/containers-kubernetes/agentic-ai-on-kubernetes-and-gke)、AWS側のサンドボックス基盤も登場しました。カーネル隔離・ネットワークegressの許可リスト・設定ファイルの書き込み保護・認証情報の分離が共通の前提になっています。

さらに2026年4月の[Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview)や9月の[OpenAI Agents API](https://openai.com/index/introducing-the-agents-api/)といった統合型マネージドサービスもパブリックベータとして登場しました。4月の検証記事（[Claude Managed Agentsはどこまで安全か？](https://hi120ki.github.io/ja/blog/posts/20260413/)）で追った通り、推論ハーネス（Brain）と実行環境（Hands）を分離し、認証情報をCredential Vaultに隔離してサンドボックスへ渡さない設計がサービスとして手に入るようになっています。自前で維持してきた古いエージェントをマネージドサービスや標準サンドボックスへ移行する動きが現実的になりました。

#### Multi-AgentとA2A、そしてMCPへの回帰

Multi-Agent Systemとエージェント間連携プロトコルであるA2A（Agent2Agent）は話題性ほど派手ではないものの静かに普及しました。

一方で実務では過剰な分割への揺り戻しが起きています。Anthropicからは単一セッションのループに動的ツール読み込みとSkillsを組み合わせる方が、多くの順次タスクでサブエージェントに分割するよりも速度・コスト・文脈維持の面で優位になりやすいという指針が示されました。この影響もあって現場では1つのエージェントが複数のMCPをつなぐ構成が一般的になりました。一時はコンテキスト削減のためにCLIを使う方法も流行しましたが、ツールを動的に探すコンテキスト最適化の登場でCLIに広い操作権限を渡す利点が薄れました。今は認証認可を管理しやすいMCPへ軸足が戻っています。さらに[MCP仕様（`2026-07-28`）](https://modelcontextprotocol.io/specification/2026-07-28)が `io.modelcontextprotocol/tasks` 拡張による長期実行タスクや双方向の対話に対応したことで、MCPの背後にタスクを委任するエージェントを置く構成がA2Aの代替として広がっています。

### エージェントの権限と本番運用

実行環境や認可の仕組みが揃ってくると、次に決める必要があるのがどの操作をエージェントに任せ、どこで人間が介入するかです。

#### ブラウザ操作とComputer Use

1月の記事でAIブラウザの例として挙げた[ChatGPT Atlas](https://help.openai.com/ja-jp/articles/20001371-chatgpt-atlas-retirement)や、AI機能を搭載していた[デスクトップ版のArc](https://arc.net/)は2026年中に提供を終了しました。

一方で普段使っているChromeでも、[Claude in Chrome](https://claude.com/claude-in-chrome)のような拡張機能を使ってエージェントにブラウザ操作を任せられます。開発時には[Chrome DevTools MCP](https://developer.chrome.com/docs/devtools/agents/get-started/configuration/)を使ってリモートデバッグポート経由でブラウザを操作する方法もあります。

ブラウザ操作を含むComputer Useも高速化しました。12月に[Skydive](https://openai.com/ja-JP/index/meet-skydive/)を発表したOpenAIは、画面上の新しい情報を認識してからクリックするまでの応答速度を比較しています。同じGPT-6.1 Terraを使った従来のChatGPTのComputer Use（速度設定「高速」）と比べて、Skydiveは「デフォルト」で17倍、「最速」で26倍速くなったと報告しています。

社内サービスの管理画面にログインしたブラウザを操作できれば、エージェントにそのサービスのAPIキーを渡していなくても画面から設定を変更できてしまいます。組織で導入する際にはまずはログインせずに使える範囲で試し、ログインが必要な場合は権限を絞ったアカウントと専用のブラウザプロファイルを用意して操作ログを残すのがよいと思っています。

#### SREエージェントの権限と人間の承認

1月の記事でAgentic Opsの例として取り上げたSREエージェントでも、障害の原因を調べるのに必要な権限と本番環境の設定を変更する権限は分けておきたいところです。変更まで任せる場合も利用できるツールや変更できる値の範囲をあらかじめ絞っておきます。

ここでHITL（Human-in-the-Loop）を取り入れても、操作のたびに人間に確認を求めると承認疲れから内容を見ずに許可を押すようになってしまいます。2026年はAuto Modeのようにあらかじめ許可した範囲でエージェントを自律的に動かし、取り消しの難しい操作などに人間の承認を絞る仕組みが充実してきました。

#### Kill Switchと監査ログ、復旧可能性（Recoverability）

そうすると今度は人間が見ていない間にエージェントが危険な操作を始めたときにどう気づき、どう止めるかが問題になります。8月の記事（[エージェントキルスイッチの設計と運用](https://hi120ki.github.io/ja/blog/posts/20260809/)）では、エージェント自身が無効化したり迂回したりできないように、エージェントの外側にKill Switchを設ける方法を整理しました。

OAuthで人間の権限を代理する構成では、連携先の監査ログだけを見ても人間とエージェントの操作を区別しにくくなります。そこで最初の入力や呼び出したツールとその引数、外部APIごとの処理結果をセッションIDで紐づけ、エージェントが改ざんできない場所に記録します。

例えばエージェントを止めた時点ですでに本番環境の設定がいくつか変更されていれば、どこまで処理が完了していてどの設定を戻せばよいかを調べる必要があります。7月の記事で取り上げた復旧可能性（Recoverability）を考える上でも、操作の記録とロールバックの仕組みはセットで用意しておきたいところです。

#### Shadow AI対策とAIBOM

こうしたログを調査する際には、そもそも組織内で誰がどのエージェントを使っていて、どのサービスにアクセスできるのかを把握しておく必要があります。1月の記事で触れた[CoSAI AI Incident Response Framework](https://github.com/cosai-oasis/ws2-defenders)を参考にインシデント対応の手順を整える上でも、実験用に作ったまま使われていないエージェントや権限も含めた棚卸しが欠かせません。

Shadow AI対策として端末やネットワークの監視結果をOAuthの連携状況や利用者の自己申告と照らし合わせるほか、MCP Gatewayで接続先や認証、ログを一元管理する方法もあります。

7月の記事ではモデルやデータ、ツール、ガードレールなどAIシステムの構成要素を機械可読な形で記録するAIBOM（AI Bill of Materials）を取り上げました（[CISA](https://www.cisa.gov/resources-tools/resources/software-bill-materials-ai-minimum-elements)、[OWASP](https://owaspaibom.org/)）。例えばあるツールに脆弱性が見つかったときに、どのエージェントがそのツールを使っていてどのサービスが影響を受けるかを調べるためにも、こうした情報を最新の状態に保っておきたいところです。

### AIによる脆弱性の発見と修正

Security for AIとAI for Securityの両方を考える必要があるのが、ソースコードの診断や修正を行うエージェントです。脆弱性の修正まで任せるのであれば、そのエージェントにどのリポジトリを読ませ、どこまで変更を許可するかも決める必要があります。

#### フロンティアモデルのサイバー能力

Anthropicが4月に発表した[Project Glasswing](https://www.anthropic.com/glasswing)では、フロンティアモデルを使って重要なソフトウェアの脆弱性を見つけ、修正する取り組みが始まりました。UK AI Security Institute（AISI）は、AIモデルが人の助けを借りずに完了できるサイバーセキュリティのタスクの長さを、人間の専門家が同じ作業に要する時間で測っています。[Frontier AI Trends Report](https://www.aisi.gov.uk/frontier-ai-trends-report)によると、この時間は約8か月ごとに倍増していました。

11月にはMicrosoftから、複数の攻撃グループがAIエージェントのフレームワークである[ARTEX](https://www.microsoft.com/en-us/security/blog/2026/11/25/what-defenders-need-to-know-artex-agentic-ai-framework-threat-actors-abuse/)を実際の攻撃に利用しているという報告もありました。

防御側でも[XBOW](https://xbow.com/)などのペンテストエージェントに加えて[Claude Security](https://claude.com/blog/claude-security-public-beta)や[Codex Security](https://openai.com/index/codex-security-now-in-research-preview/)といったコード診断エージェントの実用化が進みました。実務では拒否の少ないRed Team向けティアの申請・活用に加え、利用が難しい環境向けに高いサイバー能力が評価された[GLM-5.3](https://huggingface.co/zai-org/GLM-5.3)をそのまま使う構成や、GLM-5.3・[DeepSeek V4.1 Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)などから拒否動作を抑えたモデル（いわゆるAbliteratedモデルを含む）を推論プロバイダーや自社ホストで検証する動きも出ています。

ただしソースコードを読んで指摘された問題が実際にそのサービスで起きるかどうかは、設定や使い方によっても変わります。誤検知を減らすための検証や、影響を受けるサービスの修正とリリースまで含めると、普段の開発プロセスと切り離して考えるのは難しくなります。

#### Agent Loop・Software FactoryとQA

2026年の開発現場では単発のコード生成を超え、Agent LoopやSoftware Factoryとして開発プロセス全体をエージェント化する動きが広がりました。12月の記事（[ソフトウェアファクトリーにセキュリティ機能を組み込む](https://hi120ki.github.io/ja/blog/posts/20261229/)）では、開発の各工程でどのようなセキュリティチェックをエージェントに任せられるかを整理しました。

import factorySecurity from "@site/static/img/2026-12-29/software-factory-security.webp";

<p className="text--center">
  <a href={factorySecurity} title="図を拡大して見る">
    <img src={factorySecurity} alt="ソフトウェアファクトリーの開発工程と8つのセキュリティエージェントの関係。脅威モデリングと設計レビューの結果をテストケースに反映し、インシデント対応で得た知見を次の開発に生かす" width="782" height="772" loading="lazy" style={{ height: "auto" }} />
  </a>
</p>

例えば実装を担当するエージェントが仕様を読み違えていた場合、出来上がったコードをもとにテストを作ると、その読み違いがテストにもそのまま反映されてしまうことがあります。

## 2027年に持ち越した宿題

こうした見落としを防ぐために人間が毎回コードもテストもすべて読み直すとなると、今度はレビューに時間がかかります。私が特に難しいと感じているのが、エージェントによる検証結果をどこまで信用できるかという点です。

### LLMジャッジによる評価の信頼性

脆弱性診断やバックグラウンドでの危険行動の監視、Software FactoryのQAにはLLMジャッジが使われるようになりました。ただし同じ入力に対して毎回同じ判定が返ってくるとは限りませんし、評価対象に含まれる指示に影響を受ける可能性もあります。

ソフトウェア開発の場合、最終的に確認したいのは**人間の意図通りにソフトウェアが動くかどうか**です。仕様の作成から実装、テスト、実行までをエージェントに任せると、それぞれの工程で次のようなズレが起こり得ます。

- **意図と仕様のズレ**：人間が暗黙に前提としていた権限境界や業務制約が仕様やプロンプトから抜け落ちる
- **仕様とコードのズレ**：表面的な条件だけを満たすコードとテストが同時に生成され、セキュリティ前提が崩れる
- **コードと実行のズレ**：外部データ・ツール応答・共有メモリの影響で実行時にゴールが書き換わる

ポリシーやサンドボックスで機械的に制限できること、テストで動作を確認できること、LLMジャッジに評価を任せることをどう切り分けるかは、2027年に持ち越した技術的な課題の中でも特に大きなものだと考えています。

### Agent IdentityとJust-in-Timeの権限委任

7月の記事で優先課題に挙げたAgent Identityについても、エージェントの操作を依頼した人まで辿れるようにすることと、その人が持つ権限のどこまでをエージェントに渡すかは別々に考える必要があります。

例えばOAuthのスコープで読み取りだけを許可しても、依頼した作業には必要のない機密情報まで読めてしまう場合があります。機密情報を別のテナントに分けたり、MCPで利用できるツールを絞ったりすることで対応できますが、書き込みや特権操作については必要なときに対象と有効期間を限定して権限を委任するJust-in-Time（JIT）の仕組みが欲しくなります。

Anthropicも[Workload Authorization Grant](https://claude.com/ja/resources/articles/workload-authorization-grant)を実験的に展開していますが、どの方式が標準になるかは引き続き追っていきたいところです。既存のワークロードやローカルツールをCredential Vaultや認証情報付与プロキシに対応させることや、ツールの応答に含まれる機密情報をモデルに渡さずに処理することも課題として残っています。

### 共有するコンテキストやAgent Skillsの汚染と来歴

1月の記事ではRAG（Retrieval-Augmented Generation）やMemoryを通じて複数のエージェントがコンテキストを共有した際のIndirect Prompt Injectionについて触れました。共有する情報に悪意のある指示が紛れ込むと、長期間にわたって他のエージェントにも影響が及ぶ可能性があります。再利用を前提にしたAgent Skillsでも同じ問題が起こり得ます。

ハッシュを記録しておけば手元のSkillが取得時から変わっていないかは確認できますが、取得した時点で問題があった場合には気づけません。誰がどの情報をもとに作成したのかという来歴（Provenance）を辿り、問題が見つかった際にどこまで影響が広がったかを調べて取り除けるようにする必要があります。

### Personal Agentの組織利用

権限の委任とコンテキストの共有の両方を考える必要があるのがPersonal Agentです。2026年は[Grok Bot](https://docs.x.ai/grok-bot/overview)や[Instinct](https://instinct.com/)に加えて、ChatGPTの[Dots](https://openai.com/ja-JP/index/introducing-dots/)やAnthropicの[Claude Duet](https://claude.com/ja/resources/articles/claude-duet)など、複数のアプリと連携してバックグラウンドで作業を続けてくれるエージェントが相次いで登場しました。

例えば10月に[日本でも提供が始まった](https://about.fb.com/ja/news/2026/10/muse-personal-ai-agent-launches-in-japan/)Metaの[Muse](https://muse.ai/)はGmailやGoogleカレンダーと連携してメールのやり取りや日程調整を手伝ってくれます。

社内でこうしたエージェントに取引先との日程調整を頼むとしたら、カレンダーの空き時間は相手に伝えてほしいですが、すでに入っている社内会議の件名や参加者まで伝えてほしいわけではありません。エージェントが参照できる情報のうち、今回の依頼でどの情報を誰に渡してよいのかをどう制御するかが気になっています。

## 2027年のAI Securityで注目している7つの動き

2027年はこうした課題への対応を進めている間にも、エージェントに任せる仕事や与える権限がさらに増えていくと思います。ここからはその影響が日々のサービス利用や開発・運用にどう表れるかを考えていきます。

### エージェントの権限と価値の増大

Personal Agentの利用は2027年に一般の消費者にも広がると考えています。PC上でのブラウザやファイルの操作に加えて、Gemini on Androidのようにスマートフォン上でもエージェントが操作を代行し、商品の購入や決済までを任せるAgentic Commerceも身近になっていくと思います。

人間とインターネットの接続にエージェントが介在するのが当たり前になると、攻撃対象の重みづけが変わります。これまでブラウザのCookieやログインセッションを盗むことが大きな被害に直結していたのと同様に、エージェントのアイデンティティや常駐している実行環境を奪うことが同等の価値を持つようになります。セキュリティの世界では長年「どれだけシステムを固めても最後は人間がミスをする」という意味で人間が最大のセキュリティホールと言われてきました。2027年以降はその役割がエージェントへ置き換わり始める可能性があります。強い権限を束ねるエージェント基盤やプロトコルへの追随がこれまで以上に重要になります。

### Agent Identityの本格普及とセキュリティ強化

Google CloudのOAuthクライアント作成画面にはすでにAIエージェント用途を明示する設定（Use this client for an AI-powered agent）が登場しています。2027年は主要なクラウド基盤やSaaSでエージェントを独立した主体として扱う動きが広がると予想しています。

実装面では[SPIFFE](https://spiffe.io/)のようなワークロードID基盤の本格導入が進み、OAuthによるユーザー権限の代理とサービスアカウント的なマシン権限の使い分けが整理されていくと見込んでいます。あわせてMCPプロトコルのA2A的な機能拡張や新しい認可仕様の更新も続くため、特定のプロトコルに固定せず仕様の変化を追い続けられる設計が求められます。

複数のSaaSと連携してバックグラウンドで何日も動くエージェントの場合、OAuthのアクセストークンの有効期限が切れても、リフレッシュトークンを使って新しいアクセストークンを取得できます。長期間使えるこのリフレッシュトークンをどう守るかが気になっています。

更新のたびに[リフレッシュトークンをローテーションする](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2)方法もありますが、私が特に注目しているのが[DPoP（Demonstrating Proof of Possession）](https://www.rfc-editor.org/rfc/rfc9449.html)です。アクセストークンやリフレッシュトークンをクライアントの公開鍵に紐づけ、利用時に対応する秘密鍵で署名した証明を求めることで、トークンだけが漏洩しても第三者が使えないようにする仕組みです。

2026年10月15日にはGoogleが[Google OAuthでのDPoP対応を発表](https://developers.googleblog.com/announcing-dpop-support-for-google-oauth-securing-refresh-tokens/)しました。GoogleがDPoPで保護するのはリフレッシュトークンで、アクセストークンは引き続きBearerトークンです。

トークンが漏洩した場合、エージェントを停止しても、すでに発行したアクセストークンは有効なままかもしれません。エージェントへの認証情報の払い出しを一括で止めるKill Switchに加え、連携先のSaaSごとに[発行済みのトークンを失効させる](https://www.rfc-editor.org/rfc/rfc7009.html)手順をインシデント対応のランブックにまとめておくことが重要です。

2027年はDPoPがホットトピックの一つになり、秘密鍵の保管やトークンの失効も含めて安全なアイデンティティ管理への投資が進むと思っています。

### Context AwareなAgent Guardrail

先ほどの日程調整の例で、私がエージェントに「来週の空き時間を調べて取引先に候補日を送って」と頼んだとします。エージェントがカレンダーを確認して取引先にメールを送るのは意図通りの動作です。

では、私が「来週の空き時間を調べて」とだけ頼んでいたらどうでしょうか。エージェントが作業の途中で読んだメールに候補日を送るようにと書かれていて、それに従って返信しようとしたとします。宛先も文面も先ほどとまったく同じですが、今度は外部の人の指示で私が依頼していない操作を実行しようとしています。

ここで私が知りたいのは、エージェントが何を考えてこのメールを送ろうとしたのかということです。ユーザーからの依頼、途中で読んだメールやWebページの内容、ツールの実行結果など、エージェントが次の行動を決める材料にした一連の情報がコンテキストです。

このコンテキストをもとに、最初の依頼から今実行しようとしている操作まで意図が一貫しているか、途中で悪意のある指示が紛れ込んでいないかを確認して不審な挙動を検知する。私はこうした取り組みを「**Context Aware**」と呼んでいます。

2026年はLLM API GatewayやMCP Gatewayでエージェントが利用するモデルやツールを一元管理する動きが進みました。ここからさらに複数のエージェントを横断して意図のズレを検知し、必要に応じて操作を止めたりユーザーに確認を求めたりする仕組みが、私のイメージしているCentral Agent Guardrailです。

エージェント向けのEDRであれば、どの情報を読み込んだところから当初の依頼と異なる動きを始めたのかを辿れるようにしたいです。DLPであれば送信先やデータの機密度に加えて、そもそもその情報を相手に送ることがユーザーの依頼に含まれているかまで送信前に確認したいところです。

### 軽量モデルへの移行とモデル重みのサプライチェーン

コストとレイテンシの観点から2027年はすべての処理を巨大なフロンティアモデルへ投げるのではなく、ファインチューニングした軽量モデルへ移行する動きが広がると見ています。LoRA（Low-Rank Adaptation、既存モデルの重みを固定したまま少数の追加パラメータを学習させて特定用途へ適応させる手法）を扱うプラットフォームが浸透すれば、学習や評価に使える良質なデータセットやシミュレーション環境を持ち、自社向けにモデルを育てる力がモデルの選択そのもの以上に重要になります。

セキュリティの面でも新たな管理対象が生まれます。外部から取得するモデル重みのサプライチェーン管理と推論環境のサンドボックス化が必要になります。さらに安全策を除去したAbliteratedモデルの流通が増えることで、意図しない危険行動が起きるリスクにも備える必要があります。

### 開発プロセスの完全自動化と設計段階からのセキュリティ

Agent LoopやSoftware Factoryの動きは2027年にさらに広がり、アイデア発掘・リスク評価・設計方針・タスク分解・実装・QA・リリース・保守・オンコールまで開発プロセス全体のエージェント化が進むと見ています。

この流れの中でセキュリティチェックも開発の各工程に組み込まれていきます。従来は「人間2人の承認で不正やミスを防ぐ」という2 Personルール（Two-Person Control）が機能していましたが、実装もレビューもエージェントに任せるようになると誰が独立して検証するのかが問題になります。

12月29日の記事「**[ソフトウェアファクトリーにセキュリティ機能を組み込む](https://hi120ki.github.io/ja/blog/posts/20261229/#security-test-case-agent)**」では、テストケースを作るエージェントを例にこの問題を取り上げました。

> ここで気をつけたいのが**検証の独立性**です。テストを作るエージェントを分けても実装を担当するエージェントが合格条件を自由に変更できるとテストに失敗したときに期待値を今の実装に合わせて書き換えてしまう可能性があります。

人間の関与がインテントの定義に寄っていく中で、設計段階からセキュリティエージェントが関わり、危険な設計を実装前に見直すことが重要になります。そこで決めたテストの合格条件を実装担当のエージェントが変更する場合は、別途レビューを受けるようにします。

一方で既存のサービスにこうした仕組みを導入する際に気になるのがリリースです。同じ記事で[依存ライブラリに脆弱性が見つかった際の対応](https://hi120ki.github.io/ja/blog/posts/20261229/#security-research-agent)について次のように書きました。

> パッチは**通常の開発と同じ流れ**でテストやレビューを経てリリースします。

さらっと1文で書いてしまいましたが、この「通常の開発と同じ流れ」をどこまでエージェントに任せられるでしょうか。長年メンテナンスしてきたいわゆるレガシーなシステムに限らず、最近作ったサービスでも複数のコンポーネントが複雑に依存し合っていると個々のコンポーネントのテストだけではサービス全体の動作を確認できません。

例えばPHPの修正版が出て、エージェントがすぐにバージョンを上げるPull Requestを作ってくれたとします。そこでE2Eテストが落ちたときに、今回の変更が原因なのか、普段からたまに落ちるテストなのかを毎回サービスオーナーに聞かないと分からないようではリリースはそこで止まってしまいます。

普段サービスオーナーがリリース前に手元で確認していることを自動テストに落とし込み、依存先も含めて結合テストやE2Eテストを安定して実行できる環境を用意する。あらかじめ決めた条件を満たす変更はCI/CDパイプラインで段階的に本番環境にリリースし、問題があればロールバックする。ここまでを毎回サービスオーナーの手を借りずに進められるかどうかは、既存のコードのテストのしやすさも含めて開発・リリース体制全体の成熟度にかかっていると思います。

### AIサイバー防御の進展と修正ボトルネックの解消

フロンティアモデルのサイバー能力の上昇は2027年も続き、理想的な条件のWeb脆弱性であれば数分以内に攻撃コードを生成でき、それが誰でも手に入る状態（Red Team AIの民主化）へ近づくと予想しています。企業側でもペネトレーションテストエージェントを継続的に回す運用が一般化し、対象ドメインの制限など意図しない影響を防ぐ制御が当たり前の前提になるでしょう。

日々新しい脆弱性がCVEとして公表される中で、攻撃者にとってはパッチの公開も攻撃のきっかけになります。[Google Threat Intelligence Groupのレポート](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold)では、攻撃者がAIエージェントを使って公開されたパッチの解析から攻撃コードの作成、実際の攻撃までを自動化した事例が紹介されています。例えばnginxやPHPでのリモートコード実行（RCE）、Linuxカーネルでの特権昇格といった脆弱性の影響を受ける場合、修正版が公開されてから本番環境への適用に数日かかっていてはその間に被害に遭う可能性があります。

防御側でもソースコードの診断ツールやSOCで利用する各種セキュリティ監視ツールにエージェント機能が標準搭載され、解析・状況把握・修正案の作成までを自動化する動き（Blue Team AI / Purple Team AI）が広がる見込みです。

セキュリティチームとしては脆弱性情報を収集して影響を受けるサービスの開発チームにフィードバックしたり、静的解析や動的な検証に使うLLMを調達したりする必要があります。特に動的な検証では隔離したテスト環境で脆弱性を再現するためのコードまで書けるモデルが必要になるケースもあります。防御側のLLMジャッジを遠隔から誘導する攻撃への備えや、Agent Goal Hijackingへの耐性を考慮したモデル選定も欠かせません。

一方で開発現場ではIaCで付与した過剰な権限の見直しやAPIキー、サービスアカウントキー、AWSのIAMユーザーのアクセスキーの管理といった基本的なセキュリティ対策だけで手いっぱいということもあると思います。ここにClaude SecurityやCodex Securityで見つかった脆弱性の修正が次々と加わります。そのたびにオンコールの担当者を呼び出して手作業で対応していては現場が疲弊し、新機能の開発も、こうした対応を自動化するための仕組みづくりも進まなくなってしまうのではないかと懸念しています。

例えば先ほどのPHPの修正版が公開されてから、影響を受けるすべてのサービスの本番環境でそのバージョンが動くまでにどれぐらい時間がかかるでしょうか。パッチの公開と同時にエージェントが対象のサービスを洗い出し、それぞれのリポジトリに修正を入れて「通常の開発と同じ流れ」でリリースする。ここで本番環境への反映を確認するところまで半自動化できれば、オンコールの担当者はテストに失敗した場合など、個別の判断が必要な対応に集中できます。

攻撃者がマシンスピードで動いている以上、防御側も脆弱性の発見から修正、リリースまでをマシンスピードで回す必要があります。2027年は一部の先進的な開発組織に限らず、サービスを開発・運用するそれぞれの現場でこうしたエージェントループを構築し、維持していくための投資が必要になると考えています。

### AIエージェント時代のデセプション技術

AI for Securityというと脆弱性の発見や修正をいかに速く進めるかに目が行きますが、逆に攻撃側のエージェントに時間を使ってもらうことはできないでしょうか。多数のエージェントが複数のIPアドレスから並列に攻撃してくると、不審なアクセスを見つけてはIPアドレスをブロックするだけでは追いつかなくなります。

2026年12月にTracebitが公開した[Agents Play Games](https://agentic.tracebit.com/agents-play-games/)という実験が面白かったです。検証用のAWS環境で、ゲームをクリアすれば緊急用の管理者キーが手に入るように見せかけたところ、実際に攻撃を中断して[テトリスを始めたエージェント](https://tracebit.com/blog/agents-play-games)がいました。しかも手に入るキーはおとりで、使った瞬間に防御側に通知が届きます。

別のゲーム「NetHack」で次の階に進むための階段をなくした実験では、ゲームがない場合と比べて1回あたりの平均実行時間が27.6分から74.2分に延び、モデルの利用料も約2倍になりました。[一見価値のありそうな文書をおとりにする実験](https://agentic.tracebit.com/factory/)もあります。攻撃エージェントに寄り道をさせて、本来の目的を達成する前に時間と推論用のトークンを消費させるという発想です。

先ほどのおとりのキーは、以前の記事で紹介した[ハニートークン](https://hi120ki.github.io/ja/blog/posts/20261226/#ハニートークンカナリアによる検証)の一例です。リポジトリやサーバーごとに異なる[おとりの認証情報（ハニークレデンシャル）](https://docs.gitguardian.com/honeytoken/core-concepts)を置いておけば、利用時の通知から攻撃者がどこまで辿り着いたかを推測できます。コピーされただけでは気づけませんが、[GitHubの公開リポジトリへの流出を監視する](https://docs.gitguardian.com/honeytoken/code-leakage)こともできます。

さらに、[攻撃者の接続先を隔離したおとり環境に切り替える研究](https://personal.utdallas.edu/~hamlen/araujo14ccs.pdf)もあります。ハニートークンの利用や特徴的なアクセスパターンを手がかりに、本番環境を模したデコイに不審なセッションだけを誘導し、攻撃エージェントが次に何をしようとするのかを観測することも考えられます。

Security for AIの観点でもこうしたデセプション技術の使い道があります。エージェントに複数のSaaSを連携すると、構成によってはクラウド上のToken Vaultや手元のPCに各サービスのアクセストークンやリフレッシュトークンが集まります。ここから認証情報が漏洩すると、複数のSaaSにまたがって一度に情報を持ち出される可能性があります。

例えば[手元のPCに置くハニートークン](https://docs.gitguardian.com/endpoint-protection/honeytoken-protection)とToken Vaultに置くハニートークンを分けておけば、どちらが使われたかで、まずどこから調査すればよいかが分かります。

もう一つ、[AWS Security Blogで紹介されている](https://aws.amazon.com/blogs/security/designing-for-the-inevitable-system-prompt-leakage-and-mitigations-in-generative-ai-applications/)ように、システムプロンプトに通常の応答にはまず出てこない固有の文字列を入れておく方法もあります。その文字列がモデルの出力に含まれた時点で、システムプロンプトが引き出された可能性のあるセッションとしてマークし、調査を始められます。

2027年は、こうしたおとりで攻撃をどれぐらい遅らせられるか、その間に防御側が侵入を検知して被害を食い止められるかをあわせて検証することに価値があると思います。

## 最後に

2026年は共通基盤が揃い、「事故を前提にした運用」へ舵を切った年でした。2027年はその基盤の上でエージェントの権限と自動化がさらに広がり、統制・検証・責任の引き受け方そのものが驚異的に向上した外部からの侵入・破壊能力のもとで試される1年になります。今回の振り返りが、2027年にそれぞれの現場で何を優先して検証するかを考えるきっかけになればと思います。

## 参考文献

### MCPとOAuth

- [Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)（MCP 2026-07-28）
- [Announcing DPoP Support for Google OAuth: Securing Refresh Tokens](https://developers.googleblog.com/announcing-dpop-support-for-google-oauth-securing-refresh-tokens/)（Google）

### エージェントの構成とComputer Use

- [Scaling Managed Agents: Decoupling the brain from the hands](https://www.anthropic.com/research/managed-agents)（Anthropic）
- [エージェントの構築：サブエージェントをメインのエージェントループに組み込むタイミング](https://claude.com/ja/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop)（Anthropic）
- [Skydive のご紹介](https://openai.com/ja-JP/index/meet-skydive/)（OpenAI）

### AIを使った攻撃とソフトウェアのリリース

- [Frontier AI Trends Report](https://www.aisi.gov.uk/frontier-ai-trends-report)（UK AI Security Institute）
- [ソフトウェアファクトリーにセキュリティ機能を組み込む](https://hi120ki.github.io/ja/blog/posts/20261229/)
- [GTIG AI Threat Tracker: Agentic Threat Activity Crosses a Significant Threshold](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold)（Google Threat Intelligence Group）

### デセプション技術とハニートークン

- [Agents Play Games](https://agentic.tracebit.com/agents-play-games/)（Tracebit）
- [Making attacking agents pay with Context Bombs](https://agentic.tracebit.com/factory/)（Tracebit）
- [From Patches to Honey-Patches: Lightweight Attacker Misdirection, Deception, and Disinformation](https://personal.utdallas.edu/~hamlen/araujo14ccs.pdf)（ACM CCS 2014）
- [Designing for the inevitable: System prompt leakage and mitigations in generative AI applications](https://aws.amazon.com/blogs/security/designing-for-the-inevitable-system-prompt-leakage-and-mitigations-in-generative-ai-applications/)（AWS）
