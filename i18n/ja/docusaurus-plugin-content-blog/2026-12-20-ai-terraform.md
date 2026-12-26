---
title: Terraformで設定するOpenAIとAnthropicのWorkload Identity Federation
authors: [hi120ki]
tags: [AI, Security, GitHub]
slug: posts/20261220
image: /img/2026-12-20/ogp.png
---

# Terraformで設定するOpenAIとAnthropicのWorkload Identity Federation

OpenAIのProjectやAnthropicのWorkspaceをTerraformで作りつつ、Terraform自身の安全な認証方法およびキーが不要な推論を可能にするWorkload Identity Federationを設定する方法を紹介します。

<!-- truncate -->

Workload Identity Federationに関してはGitHubやAWSを始めとして様々なサービスが対応していますが、今回はGoogle CloudのサービスアカウントからOpenAIとAnthropicのモデルをAPIキーなしで呼び出す構成で両社のWorkload Identity Federation（WIF）を設定しました。

またこれらの構成をGitHub Actionsを通じてTerraformで管理し、Pull Requestを作るとGitHub Actionsで`terraform plan`が、mainブランチにマージすると`terraform apply`が実行されるようにしています。

これでAPIキーを管理しなくてよくなるかと思ったのですが、OpenAIとAnthropicのTerraformでの設定にはそれぞれ異なる認証方法が必要になります。Anthropicでは管理権限に関してもWorkload Identity Federationを使うことが可能でしたが、OpenAIではAdmin APIキーが必要になります。このため、両社での認証方法の違いを理解した上でTerraformを設定する必要があります。

この記事では[サンプルのコード](https://github.com/hi120ki/ai-terraform-sample)に沿って最初の設定からGoで推論を試すところまで紹介します。

## GitHub ActionsからGoogle Cloudに接続

最初にTerraformを実行しているときの認証の流れを図にしてみました。

<img src={require("@site/static/img/2026-12-20/terraform-flow-ja.png").default} alt="GitHub ActionsからOIDCでGoogle CloudとAnthropicに認証し、Secret ManagerからOpenAIのAdmin APIキーを取得する流れ" width="730" />

Anthropicの管理APIを呼び出すところだけを見るとGoogle Cloudは登場しません。それでも最初にGoogle Cloudを設定するのは、Terraformが作ったリソースのIDなどを記録するstateをCloud Storageに保存しているためです。

今回は[tfaction](https://github.com/suzuki-shunsuke/tfaction)を使い、以下の3つのディレクトリでstateを分けています。

- [terraform/backend](https://github.com/hi120ki/ai-terraform-sample/tree/main/terraform/backend)でstateを保存するCloud Storageのバケット、GitHub Actions用のWIFとIAM、Secret Manager、推論用のサービスアカウントを作ります。
- [terraform/anthropic](https://github.com/hi120ki/ai-terraform-sample/tree/main/terraform/anthropic)でWorkspaceとClaude APIを呼び出すためのWIFを作ります。
- [terraform/openai](https://github.com/hi120ki/ai-terraform-sample/tree/main/terraform/openai)でProjectとOpenAI APIを呼び出すためのWIFを作ります。

この先はGoogle Cloudに実際にリソースを作ります。

| 開く画面                                                                                    | ここで用意するもの                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [GitHubのリポジトリ作成](https://github.com/new)                                            | OwnerとRepository nameを決め、公開範囲を**Private**にします。READMEや.gitignore、ライセンスは追加せず「Create repository」を押します。                                                           |
| [Google Cloudのプロジェクト作成](https://console.cloud.google.com/projectcreate)            | プロジェクト名を入力し、プロジェクトIDを控えて「作成」を押します。[お支払い](https://console.cloud.google.com/billing)で課金先を確認します。APIの有効化やIAMの設定ができるアカウントを使います。 |
| [Claude Consoleの組織設定](https://platform.claude.com/settings/organization)               | 管理する組織を選びます。組織の管理者としてサービスアカウントとフェデレーションルールを作成します。                                                                                               |
| [OpenAI PlatformのAdmin keys](https://platform.openai.com/settings/organization/admin-keys) | 対象の組織で「Create new Admin key」が使えることを確認します。キーを作るのは保存先を用意してからです。                                                                                           |

### GitHubとGoogle CloudのIDを調べる

[GitHub CLI](https://cli.github.com/)と[Google Cloud CLI](https://cloud.google.com/sdk/docs/install)をインストールしてターミナルを開き直します。`gh auth login`ではGitHub.com、HTTPS、ブラウザでのログインを選びます。続いて`gcloud auth login`で先ほどのプロジェクトを管理できるGoogleアカウントを選びます。

以下はZIPを展開したフォルダを先ほど作った空のリポジトリに接続する例です。たとえばGitHubのアドレスが`https://github.com/example-org/ai-terraform`なら`OWNER/REPO`は`example-org/ai-terraform`です。`YOUR_PROJECT_ID`にはGoogle CloudのプロジェクトIDを入れます。

```bash
git init -b main
git remote add origin https://github.com/OWNER/REPO.git
gh api repos/OWNER/REPO --jq '{repository: .full_name, repository_id: .id, owner: .owner.login, owner_id: .owner.id}'
gcloud projects describe YOUR_PROJECT_ID --format='yaml(projectId,projectNumber)'
```

[terraform/backend/variable.tf](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/variable.tf)の各変数の`default`に、以下の値を設定します。数値IDも文字列で指定します。

| 出力の項目      | 書き換える変数               | このあと使う表記               |
| --------------- | ---------------------------- | ------------------------------ |
| `repository`    | `github_repository`          | `OWNER/REPO`                   |
| `repository_id` | `github_repository_id`       | `REPO_ID`                      |
| `owner`         | `github_repository_owner`    | `OWNER`                        |
| `owner_id`      | `github_repository_owner_id` | `OWNER_ID`                     |
| `projectId`     | `project_id`                 | Google CloudのプロジェクトID   |
| `projectNumber` | `project_number`             | Google Cloudのプロジェクト番号 |

同じファイルの`inference_impersonator_email`には最後に手元で推論を試す人のGoogleアカウントのメールアドレスを指定します。ここで指定した人は両社のモデルを使えるようになります。

Google CloudのプロジェクトIDとプロジェクト番号は両方使います。たとえばプロジェクトIDが`my-ai-project`でプロジェクト番号が`123456789012`の場合は以下のようになります。

| 設定する場所                                                                                                                                                                 | 設定例                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 3つの`provider.tf`の`backend "gcs"`と[Conftestのポリシー](https://github.com/hi120ki/ai-terraform-sample/blob/main/policy/security.rego)の`approved_backend`にあるバケット名 | `my-ai-project-tfstate`                                                                        |
| [tfaction-root.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/tfaction-root.yaml)の`OPENAI_GSM_PROJECT_ID`                                                   | `my-ai-project`                                                                                |
| 同じファイルの`gcp_service_account`（backendのplanの場合）                                                                                                                   | `example-sa-0@my-ai-project.iam.gserviceaccount.com`                                           |
| 同じファイルの`gcp_workload_identity_provider`                                                                                                                               | `projects/123456789012/locations/global/workloadIdentityPools/github/providers/github-actions` |

`@`より前の部分は[Google Cloudのサービスアカウント](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_service_account.tf)の`account_id`です。3つのディレクトリにそれぞれplan用とapply用があるので、メールアドレスとWIF Providerはそれぞれ6か所書き換えます。公開サンプルの`example-sa-0`などの名前を変える場合は作成側も一緒に変更してください。

バケット名をポリシーにも書いているのは、たとえばPRでstateの保存先を別のバケットに変更されたらそこで気づけるようにするためです。手元でもGitHub Actionsと同じチェックを実行できます。

```bash
mise exec -- conftest verify
mise exec -- conftest test terraform/*/*.tf
```

1つ目は[ポリシーのテスト](https://github.com/hi120ki/ai-terraform-sample/blob/main/policy/security_test.rego)を実行し、2つ目は実際のTerraformのコードをチェックします。バケット名に加えて`prefix`が許可した3つの値のいずれかに一致するかも確認しているので、こちらは`terraform/backend`、`terraform/anthropic`、`terraform/openai`のままにしておきます。

### Terraformを実行するワークフローをmainに固定する

ここでGitHub Actions側も設定しておきます。たとえばPull Requestで実行するワークフローの名前を`plan`に限定するとどうなるでしょうか。GitHub Actionsの`name`は別のファイルにも同じ値を設定できます。ファイル名まで指定しても、今度はPull Requestでそのファイル自体を変更できます。

そこで認証からTerraformの実行までを[Reusable Workflow](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-with-reusable-workflows)にまとめました。[plan.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/plan.yaml)からは次のように呼び出します。

```yaml
jobs:
  plan:
    uses: OWNER/REPO/.github/workflows/workflow_call_plan.yaml@main
    permissions:
      id-token: write
      contents: read
      pull-requests: write
      actions: read
```

同じリポジトリでも`./.github/workflows/…`と相対パスで書くと呼び出し元と同じコミットが使われます。今回は所有者名とリポジトリ名まで書き、明示的に`@main`を指定します。公開サンプルの`hi120ki/ai-terraform-sample`は[apply.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/apply.yaml)と[ghalint.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/ghalint.yaml)も含め、実行用リポジトリの名前に置き換えてください。

[Google CloudのWIF Provider](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_iam_workload_identity_pool_provider.tf)でチェックするのはGitHubが署名するOIDCトークンの2つのクレームです。たとえばPR番号が42の場合は以下のようになります。

| クレーム                   | plan                                                                   | apply                                                                   |
| -------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 呼び出し元の`workflow_ref` | `OWNER/REPO/.github/workflows/plan.yaml@refs/pull/42/merge`            | `OWNER/REPO/.github/workflows/apply.yaml@refs/heads/main`               |
| 実行側の`job_workflow_ref` | `OWNER/REPO/.github/workflows/workflow_call_plan.yaml@refs/heads/main` | `OWNER/REPO/.github/workflows/workflow_call_apply.yaml@refs/heads/main` |

PR番号は毎回変わるので、planは`ref`の形式を確認してからパスと`ref`を連結して比較します。さらに所有者とリポジトリの名前・数値ID、イベント、対象ブランチを確認します。[IAM](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_service_account_iam_member.tf)ではリポジトリIDとイベントの組み合わせでplanとapplyのサービスアカウントを分けています。

ここでplanは読み取りだけで済みそうですが、実はバケットへの書き込みも必要です。たとえばOpenAIのplanを実行するとTerraformはstateをロックするために`terraform/openai/default.tflock`を作り、処理が終わると削除します。そこで[バケットのIAM](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_storage_bucket_iam_member.tf)では`terraform/openai/`以下の読み取りを許可し、書き込みはこのロックファイルだけに絞っています。ほかの2つのディレクトリでも同じ設定をするので`for_each`でディレクトリ名とサービスアカウントの組み合わせを渡しています。

`@main`はmainの更新に追従します。GitHubのリポジトリの「Settings」→「Rules」→「Rulesets」で[ブランチとタグのルール](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)を確認します。mainに直接pushできる人や同名のタグを作れる人を制限し、ワークフローやローカルActionの変更にはレビューを設定しておきます。新しいリポジトリにサンプルのファイルを一度に全部pushすると、まだ用意できていない認証設定でapplyが始まってしまいます。

そこで最初は[planの実行定義](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_plan.yaml)、[applyの実行定義](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_apply.yaml)と[対象一覧の取得](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_list.yaml)を先にmainに置きます。`plan.yaml`と`apply.yaml`を追加するのはローカルでbackendを作り、後述の管理APIの認証設定が終わってからです。

最初のpushはこの3ファイルだけです。

```bash
git add .github/workflows/workflow_call_*.yaml
git commit -m "ci: add reusable Terraform workflows"
git push -u origin main
```

既存環境では呼び出し元を切り替えてからGoogle CloudとAnthropicの認証条件を更新します。Google CloudのWIF設定を管理する権限は移行中もローカルで使えるようにしておきます。

### 初回だけローカルでbackendを作成する

stateの保存先になるバケットもTerraformで作るため、初回は[terraform/backend/provider.tf](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/provider.tf)の`backend "gcs"`ブロックだけをコメントアウトします。

Terraform用の認証情報を取得し、ローカルでbackendを作成します。`apply`で対象のプロジェクトIDとバケット名を確認してから`yes`と入力します。

```bash
gcloud auth application-default login
mise exec -- terraform -chdir=terraform/backend init
mise exec -- terraform -chdir=terraform/backend apply
```

バケットができたら`backend "gcs"`ブロックのコメントを外し、ローカルのstateをバケットに移します。

```bash
mise exec -- terraform -chdir=terraform/backend init -migrate-state
mise exec -- terraform -chdir=terraform/backend plan
mise exec -- terraform -chdir=terraform/backend output
```

移行時にstateのコピーを承認し、planで作成済みのリソースが再度作られないことを確認します。ローカルのstateやバックアップはGitに含めません。

出力された`inference_service_account_email`と`inference_service_account_unique_id`を[Anthropic](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/variable.tf)と[OpenAI](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/variable.tf)両方の`gcp_inference_service_account_email`と`gcp_inference_service_account_unique_id`に設定します。後者はGoogleが発行するIDトークンの`sub`に入る値です。

## AnthropicのAdmin APIをGitHub Actionsからキーレスで使う

Anthropicでは[フェデレーションルールのOAuthスコープに`org:admin`を指定](https://platform.claude.com/docs/en/manage-claude/wif-admin-api)するとAdmin APIを呼び出せます。Terraformでこのルールを使いたいので、最初のGitHub Actions用の設定はClaude Consoleで作っておきます。

### サービスアカウントと発行者を作る

Claude Consoleの[サービスアカウント](https://platform.claude.com/keys/service-accounts)を開きます。サービスアカウントはGitHub Actionsが作業するときに使うアカウントです。先ほどGoogle Cloudに作ったものと名前が似ていますが、ここではAnthropicの組織に2つ作ります。

1. 「サービスアカウントを作成」を押し、名前に`terraform-anthropic-plan`と入力します。
2. 「組織での役割」を「開発者」から「管理者」に変更します。「ワークスペース」には既存のもの（ここでは`Default`）を選び「サービスアカウントを作成」を押します。
3. 同じ手順で`terraform-anthropic-apply`を作ります。

次に[Workload identityの発行者](https://platform.claude.com/keys/workload-identity?tab=issuers)を開いて「発行者を登録」を押します。名前は`github-actions-ci`、発行者は`https://token.actions.githubusercontent.com`です。このURLは画面を開くためのものではなく、GitHubが発行するトークンに書かれている発行元の値です。「JWKS ソース」は「OIDC ディスカバリー」のままにして「登録」を押します。planとapplyで同じ発行者を使うので登録は1回です。

<img src={require("@site/static/img/2026-12-20/claude-issuer-ja.png").default} alt="GitHub ActionsのURLを発行者に指定したClaude Consoleの登録画面" width="713" />

<details>
<summary>英語表示で見る</summary>

<img src={require("@site/static/img/2026-12-20/claude-issuer-en.png").default} alt="GitHub ActionsのURLを発行者に指定したClaude Consoleの登録画面（英語）" width="713" />

</details>

ここで注意したいのが**plan用のサービスアカウントも管理権限を持つ**ことです。今回の設定では両方に組織のAdminロールを付与しています。アカウントを分けるとどちらの処理に使ったか区別できますが、plan用のトークンでも組織の設定を変更できます。ワークスペースIDを指定してもAdmin APIの操作範囲はそのワークスペースに限定されません。

### Pull Requestとmainへのpushを区別する

[Workload identityのルール](https://platform.claude.com/keys/workload-identity?tab=rules)を開きます。ここで設定するのは、たとえば「このリポジトリのPull Requestでplanを実行しているときだけ`terraform-anthropic-plan`を使えるようにする」という条件です。

先に設定した結果を載せておきます。ルール名をクリックするとこの画面が開きます。黒塗りの部分には自分のリポジトリの所有者名、リポジトリ名とそれぞれの数値IDが入ります。

<img src={require("@site/static/img/2026-12-20/claude-plan-ja.png").default} alt="設定済みのplan用ルール。pull_requestの条件とorg:adminのスコープ、有効期間1時間を確認" width="556" />

<details>
<summary>plan用のルールを英語表示で見る</summary>

<img src={require("@site/static/img/2026-12-20/claude-plan-en.png").default} alt="設定済みのplan用フェデレーションルール（英語）" width="556" />

</details>

<details>
<summary>apply用のルールを見る（日本語）</summary>

<img src={require("@site/static/img/2026-12-20/claude-apply-ja.png").default} alt="設定済みのapply用ルール。pushとrefs/heads/mainの条件を確認" width="556" />

</details>

<details>
<summary>apply用のルールを英語表示で見る</summary>

<img src={require("@site/static/img/2026-12-20/claude-apply-en.png").default} alt="設定済みのapply用フェデレーションルール（英語）" width="556" />

</details>

「新しいルール」を押して、まずは次の表のplanの列を使って入力していきます。

1. 「基本情報」でルール名を入力し、発行者に先ほど登録した`github-actions-ci`を選びます。
2. 「照合設定」は「パターンマッチ」を選び「サブジェクトパターン」を入力します。「追加のクレーム条件」には表の`repository_id`以降を1行ずつ設定します。たとえば「クレームキー」に`event_name`、「期待値」に`pull_request`と入れます。「クレームを追加」で行を増やし、「指定なし」の行は飛ばします。
3. 「期待されるオーディエンス」には`https://api.anthropic.com`と入力します。「対象」のサービスアカウントは`terraform-anthropic-plan`を選びます。
4. 「認可」で「すべてのワークスペースで有効化」を選び、「OAuth スコープ」を初期値の`workspace:developer`から`org:admin`に変更します。「トークンの有効期間」は「1 時間」のままにします。
5. 「ルールを作成」を押します。apply用は「対象」に`terraform-anthropic-apply`を選び、表のapply列に沿って作成します。

以下の`OWNER`と`REPO`はリポジトリの所有者名とリポジトリ名、`OWNER_ID`と`REPO_ID`は最初に取得した数値に置き換えます。たとえば所有者が`example-org`、所有者IDが`123`、リポジトリが`ai-terraform`、リポジトリIDが`456`ならplanのサブジェクトは`repo:example-org@123/ai-terraform@456:pull_request`です。

| 設定                  | plan                                                                   | apply                                                                   |
| --------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ルール名              | `gha-terraform-anthropic-plan`                                         | `gha-terraform-anthropic-apply`                                         |
| 対象                  | `terraform-anthropic-plan`                                             | `terraform-anthropic-apply`                                             |
| サブジェクトパターン  | `repo:OWNER@OWNER_ID/REPO@REPO_ID:pull_request`                        | `repo:OWNER@OWNER_ID/REPO@REPO_ID:ref:refs/heads/main`                  |
| `repository_id`       | `REPO_ID`                                                              | `REPO_ID`                                                               |
| `repository_owner_id` | `OWNER_ID`                                                             | `OWNER_ID`                                                              |
| `event_name`          | `pull_request`                                                         | `push`                                                                  |
| `workflow`            | `plan`                                                                 | 指定なし                                                                |
| `ref`                 | 指定なし                                                               | `refs/heads/main`                                                       |
| `workflow_ref`        | 指定なし                                                               | `OWNER/REPO/.github/workflows/apply.yaml@refs/heads/main`               |
| `job_workflow_ref`    | `OWNER/REPO/.github/workflows/workflow_call_plan.yaml@refs/heads/main` | `OWNER/REPO/.github/workflows/workflow_call_apply.yaml@refs/heads/main` |

AnthropicはGitHubのトークンを直接検証します。Google Cloud側の条件はここには適用されないので、両方のルールに`job_workflow_ref`を追加します。planでは`workflow`に加え、呼び出されたワークフロー内でも呼び出し元のパスとPRのrefを照合しています。

サブジェクトに`@`と数値IDが含まれているのは[GitHubのimmutable subject claims](https://docs.github.com/en/actions/reference/security/oidc)を使っているためです。リポジトリの設定やGitHub ActionsのEnvironmentの有無によって`sub`は変わります。条件が合わないときはワイルドカードで広げず、実際のジョブの`sub`と比較してください。トークンそのものはログに出さないようにします。

### PRのコードはどこまで信用できるか

今回mainに固定したのは実行手順です。planでチェックアウトするのはPRをマージした場合のコードなので、Terraformの設定やProviderもそのジョブの権限で動きます。forkからのPRは実行対象から外し、ワークフローやtfactionの設定などをTerraformと一緒に変更すると認証前に止めています。CIの変更は専用のPRで先にマージします。

今回はGitHub Environmentsを使っていません。同じリポジトリにブランチを作れる人が管理権限を使ってよいことが前提です。外部のPRを受け付ける公開サンプルには管理用のWIFを接続しません。

planの前に人の確認を挟みたい場合は、[GitHub Environmentの保護ルール](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)でRequired reviewersを設定し、Reusable Workflowの実行ジョブに`environment: terraform-plan`を指定します。利用できる機能はプランとリポジトリの公開範囲によって変わります。この場合は`sub`の末尾が`:pull_request`から`:environment:terraform-plan`に変わるので、Anthropicのサブジェクトパターンも更新します。Google Cloud側でもEnvironmentを必須にする場合はplanの属性条件で`assertion.environment`を照合します。

### tfactionにルールのIDを渡す

[tfaction-root.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/tfaction-root.yaml)の`terraform/anthropic`にある`terraform_plan_config.env`を以下のように設定します。`terraform_apply_config.env`ではルールIDとサービスアカウントIDをapply用のものに変更します。

```yaml
env:
  ANTHROPIC_WIF_ENABLED: "true"
  ANTHROPIC_WIF_ORGANIZATION_ID: "<組織のUUID>"
  ANTHROPIC_WIF_FEDERATION_RULE_ID: "<plan用のルールID>"
  ANTHROPIC_WIF_SERVICE_ACCOUNT_ID: "<plan用のサービスアカウントID>"
  ANTHROPIC_WIF_WORKSPACE_ID: "<既存のワークスペースID>"
```

`<`と`>`も含めて実際の値に置き換え、ダブルクォートは残します。どれもClaude Consoleからコピーできます。

| 値をコピーする画面                                                                               | 貼り付ける場所                                                                                                                                              | planとapplyで使う値      |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| [組織設定](https://platform.claude.com/settings/organization)の「組織ID」                        | `ANTHROPIC_WIF_ORGANIZATION_ID`と[variable.tf](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/variable.tf)の`organization_id` | 共通                     |
| [ワークスペース](https://platform.claude.com/settings/workspaces)の既存の`Default`行のID         | `ANTHROPIC_WIF_WORKSPACE_ID`                                                                                                                                | 共通                     |
| [ルール](https://platform.claude.com/keys/workload-identity?tab=rules)のID（`fdrl_`で始まる値）  | `ANTHROPIC_WIF_FEDERATION_RULE_ID`                                                                                                                          | それぞれのルールのID     |
| [サービスアカウント](https://platform.claude.com/keys/service-accounts)のID（`svac_`で始まる値） | `ANTHROPIC_WIF_SERVICE_ACCOUNT_ID`                                                                                                                          | それぞれのアカウントのID |

後からTerraformで作る推論用のワークスペースはまだありません。ここで既存のワークスペースを指定しているのはそのためです。

GitHub Actionsのジョブに`id-token: write`を付与すると[自作のComposite Action](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/actions/anthropic-wif-auth/action.yaml)がGitHubからOIDCトークンを取得し、ランナーの一時ディレクトリにトークンと`ci`プロファイルを書き込みます。[AnthropicのTerraform Provider](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/terraform/authentication)はこのプロファイルを使って認証します。

## OpenAIのAdmin APIキーをSecret Managerから取得する

OpenAIにも[GitHub ActionsからWIFを使う方法](https://developers.openai.com/api/docs/guides/workload-identity-federation/github-actions)があります。ただ、この方法で認証するのはProjectに所属するサービスアカウントです。今回はそのProject自体をTerraformで作りたいので、[公式Terraform Providerが利用するAdministration API](https://developers.openai.com/api/docs/guides/terraform)のAdmin APIキーが必要になります。

そこでGoogle Cloudのstateにアクセスする際に使った認証をそのまま利用し、Secret Managerからキーを取得するようにしました。

### OpenAIのAdmin APIキーを発行してSecret Managerに登録する

Google Cloudの[Secret Manager](https://console.cloud.google.com/security/secret-manager)でbackendを作ったプロジェクトを選びます。

[OpenAI PlatformのAdmin keys](https://platform.openai.com/settings/organization/admin-keys)でplan用とapply用のキーを1つずつ発行し、Secret Managerに登録します。

1. 「Create new Admin key」を押します。`Name`には用途がわかるように`terraform-plan`と入力します。
2. 有効期限を運用に合わせて選び、`Permissions`で**Read only**を選びます。
3. 「Create admin key」を押して表示されたキーの値をコピーします。次の手順でSecret Managerに保存するまで発行画面は閉じずにおきます。

<img src={require("@site/static/img/2026-12-20/openai-admin-ja.png").default} alt="OpenAIのAdmin keyの作成画面でRead onlyを選択したところ" width="444" />

<details>
<summary>英語表示で見る</summary>

<img src={require("@site/static/img/2026-12-20/openai-admin-en.png").default} alt="OpenAIのAdmin keyの作成画面でRead onlyを選択したところ（英語）" width="444" />

</details>

Google Cloudに戻ります。backendで作ったのは[Secretの定義](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_secret_manager_secret.tf)までなので、ここで最初の値を登録します。

1. [Secret Manager](https://console.cloud.google.com/security/secret-manager)で**`openai-admin-read-key`**の行の右端にある「︙」（その他の操作）を押して「新しいバージョンを追加」を選びます。
2. 「シークレットの値」に先ほどのキーを貼り付けて「新しいバージョンを追加」を押します。引用符や`OPENAI_ADMIN_KEY=`は付けません。
3. 追加したバージョンが有効になったら、キーの発行画面を閉じます。
4. [Admin keys](https://platform.openai.com/settings/organization/admin-keys)に戻り、apply用に`terraform-apply`という名前でもう1つ作ります。こちらはProject、ロール、サービスアカウント、WIFの作成や更新も行うので、組織の管理者と必要な書き込み権限を確認して設定します。今度は**`openai-admin-key`**に同じ手順で登録します。

一番気をつけたいのはapply用のキーをplan用のSecretに入れないことです。間違えるとPull Requestのジョブに書き込み権限を渡してしまいます。キーの値を貼り付けるのは「シークレットの値」の欄だけです。`.env`やTerraformのコード、GitHubのコメントには貼りません。

| tfactionの設定           | Secret名                | 読み取りを許可するGoogle Cloudのサービスアカウント（Terraform上の名前） |
| ------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| `terraform_plan_config`  | `openai-admin-read-key` | `terraform_openai_plan`                                                 |
| `terraform_apply_config` | `openai-admin-key`      | `terraform_openai_apply`                                                |

<img src={require("@site/static/img/2026-12-20/secret-manager-ja.png").default} alt="Secret Managerに作成したplan用とapply用のSecret" width="527" />

<details>
<summary>英語表示で見る</summary>

<img src={require("@site/static/img/2026-12-20/secret-manager-en.png").default} alt="Secret Managerに作成したplan用とapply用のSecret（英語）" width="527" />

</details>

[SecretごとのIAM](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_secret_manager_secret_iam_member.tf)でそれぞれのサービスアカウントに`roles/secretmanager.secretAccessor`を付与しています。[tfaction-root.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/tfaction-root.yaml)の`terraform/openai`では、`OPENAI_GSM_SECRET_ID`に表のSecret名を指定します。

実際に[planのワークフロー](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_plan.yaml)を見ると、terraform initやlintが終わったところで`google-github-actions/get-secretmanager-secrets`を呼び出しています。取得した値は次のPlanステップの環境変数として渡しています。applyでも同じ流れです。

```yaml
env:
  OPENAI_ADMIN_KEY: ${{ steps.openai.outputs.admin_key }}
```

GitHubにAdmin APIキーを保存する必要はありませんが、実行中のジョブではキーを扱います。キーをローテーションするときはSecret Managerに新しいバージョンを登録し、切り替えを確認してからOpenAI側で古いキーを無効にします。

## Terraformで推論用のWIFを作る

ここまででようやくTerraformから両社の管理APIを呼び出せるようになりました。あとはPull Requestを作るだけなのですが、初回は少し工夫が必要です。

たとえば[terraform/openai/tfaction.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/tfaction.yaml)を開くとコメントを除いて`{}`しか書かれていません。これでtfactionがこのディレクトリをTerraformの実行対象として認識します。先ほどCIの設定とTerraformを同じPRで変更できないようにしたので、このファイルも`.tf`ファイルと一緒に追加すると認証前に止まってしまいます。

初回は以下の3つのPRに分け、順番にマージします。

### 1つ目のPRで実行環境を用意する

ローカルで適用した`terraform/backend`とCIの設定を先に入れます。`terraform/anthropic`と`terraform/openai`には`tfaction.yaml`だけを置きます。コミット前に`.env`、state、バックアップ、キーの値が含まれていないか確認します。

```bash
git switch -c setup/base
git add .editorconfig .gitignore .tflint.hcl .github/actions .github/dependabot.yml
git add AGENTS.md Makefile README.md ghalint.yaml mise.toml policy prek.toml sample tfaction-root.yaml
git add terraform/backend terraform/anthropic/tfaction.yaml terraform/openai/tfaction.yaml
git diff --cached --name-only

git commit -m "chore: configure Terraform and the state backend"
git push -u origin setup/base
gh pr create --base main --fill
```

このPRの時点では、まだplanを呼び出すワークフローがありません。

### 2つ目のPRでGitHub Actionsを有効にする

```bash
git switch main
git pull --ff-only
git switch -c setup/workflows
git add .github/workflows/plan.yaml .github/workflows/apply.yaml .github/workflows/actions.lock
git commit -m "ci: enable plan and apply"
git push -u origin setup/workflows
gh pr create --base main --fill
```

このPRではTerraformのファイルを変更しないため、マージ後は`list`だけが実行され、`apply`はスキップされます。

### 3つ目のPRでProjectとWorkspaceを作る

```bash
git switch main
git pull --ff-only
git switch -c setup/inference
git add terraform/anthropic/*.tf terraform/anthropic/.terraform.lock.hcl
git add terraform/openai/*.tf terraform/openai/.terraform.lock.hcl
git commit -m "feat: configure inference for Anthropic and OpenAI"
git push -u origin setup/inference
gh pr create --base main --fill
```

PRにAnthropicとOpenAIのplan結果がコメントされます。初回から削除や置き換えが含まれていたら、マージ前に対象の組織とstateの保存先を確認してください。

推論用サービスアカウントに付与する権限と認証条件は以下のとおりです。

| 設定                         | [Anthropicのルール](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/anthropic_federation_rule.tf) | [OpenAIのルール](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/openai_workload_identity_federation_rule.tf) |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 認証先                       | `gcp-inference` Workspace                                                                                                      | `gcp-inference` Project                                                                                                                 |
| GoogleのIDトークンのaudience | `https://api.anthropic.com`                                                                                                    | `https://api.openai.com/v1`                                                                                                             |
| 一致させるクレーム           | `sub`と`email`                                                                                                                 | `sub`と`email`                                                                                                                          |
| 推論の権限                   | `workspace:inference`                                                                                                          | `api.model.request`                                                                                                                     |

mainにマージしてapplyが完了すると、[OpenAIのProjects](https://platform.openai.com/settings/organization/projects)と[Claude Consoleのワークスペース](https://platform.claude.com/settings/workspaces)にそれぞれ`gcp-inference`が作られます。[Claude Consoleのルール](https://platform.claude.com/keys/workload-identity?tab=rules)にはGoogleを発行者とする推論用のルールが加わります。トークンの有効期間は10分です。

<img src={require("@site/static/img/2026-12-20/claude-rules-ja.png").default} alt="Claude ConsoleのGitHub Actions用の2つのルールとGoogle Cloudの推論用ルール" width="841" />

<details>
<summary>英語表示で見る</summary>

<img src={require("@site/static/img/2026-12-20/claude-rules-en.png").default} alt="Claude ConsoleのGitHub Actions用の2つのルールとGoogle Cloudの推論用ルール（英語）" width="841" />

</details>

こうして並べてみると最初に手で設定した2つのルールの発行者が`github-actions-ci`、Terraformで作った`gcp-inference`の発行者が`gcp`になっているのがわかります。

## WIFを設定した後にAPIキーの新規作成を止める

せっかくWIFで推論できるようにしても、管理画面からいつでも有効期限のないAPIキーを作れると、またそのキーを管理することになります。そこで推論にWIFだけを使う場合にどこを設定すればよいか、両社の管理画面で確認してみました（2026年12月18日）。

少し紛らわしいのが、同じことをするのにAnthropicはオフ、OpenAIはオンにするところです。

| 対象                  | 開く画面                                                                                                                  | 設定                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Anthropicの組織全体   | [Claude Consoleのセキュリティ](https://platform.claude.com/settings/security) → ポリシー                                  | 「新しい API キーの作成を許可する」を**オフ**                       |
| OpenAIの特定のProject | [Projects](https://platform.openai.com/settings/organization/projects) → `gcp-inference` → General → API キーのガバナンス | 「API キーの新規作成をすべて無効にする」を**オン**にしてSave        |
| OpenAIの全Project     | [組織のGeneral](https://platform.openai.com/settings/organization/general) → API キーのガバナンス                         | 全Projectで新しいキーが不要な場合だけ、同じ項目を**オン**にしてSave |

OpenAIでは`Default project`にも同じ設定があります。ほかのProjectでまだキーを発行する場合は、まず`gcp-inference`だけに設定できます。Anthropicで確認できたのは組織単位の設定で、オフにすると[管理者キー](https://platform.claude.com/keys/admin-keys)の作成も無効と表示されました。ほかのチームのキー更新に影響しないか先に確認しておきます。

**新規作成を止めても発行済みのキーは使えます。** [Claude ConsoleのAPIキー](https://platform.claude.com/keys/api-keys)と[OpenAIのAPI keys](https://platform.openai.com/settings/organization/api-keys)で利用先と有効期限を確認し、WIFに切り替えたアプリが動くのを確認してから古いキーを失効させます。今回Terraform用に作ったOpenAIのAdmin APIキーは引き続き必要です。

一時的にキーを使う場合は、たとえば検証が1週間なら有効期限を7日以内にします。[Anthropicの発行画面では7日を選べます](https://platform.claude.com/docs/ja/manage-claude/api-keys)。[OpenAIでは組織やProjectで有効期間の上限を設定できます](https://developers.openai.com/api/docs/guides/production-best-practices)。個別のキーに期限を付けることと、全員に上限を適用することは区別しておきます。

ちなみに今回使った[OpenAI Provider](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/.terraform.lock.hcl)の2.4.0では、個人所有のProjectキーとサービスアカウントキーの発行可否を組織単位で`openai_organization_api_key_settings`で管理できます。[Anthropic Provider](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/.terraform.lock.hcl)の0.3.0では`anthropic_workspace`にキーの有効期間を制限する項目はありませんでした。このサンプルでは組織全体の設定は変更していません。

ほかに見ておきたいのが外部ツールへの接続です。今回のようにテキストを1回送るだけならWeb検索やMCPは使いません。[Claude Consoleの機能](https://platform.claude.com/settings/capabilities)では組織で使わない機能をオフにし、[OpenAIのHosted tools](https://platform.openai.com/settings/organization/data-controls/hosted-tools)ではResponses APIでツールを使うProjectだけを許可できます。

## Goから同じGoogle Cloudのサービスアカウントで推論してみる

ここからはGitHub Actionsが登場しません。最初の図と比較するとOpenAIのAdmin APIキーを取得する処理もなくなっています。

<img src={require("@site/static/img/2026-12-20/inference-flow-ja.png").default} alt="GoからGoogleのIDトークンをAnthropicとOpenAIの短期トークンに交換する流れ" width="440" />

3つ目のPRのマージ後、GitHubの「Actions」で`apply`が成功したら、手元で`git switch main`と`git pull --ff-only`を実行します。stateを読めるアカウントで以下を実行し、Terraformで作ったリソースのIDを取得します。[Goのサンプル](https://github.com/hi120ki/ai-terraform-sample/tree/main/sample)の`.env`もこのタイミングで用意します。

```bash
mise exec -- terraform -chdir=terraform/anthropic init
mise exec -- terraform -chdir=terraform/anthropic output
mise exec -- terraform -chdir=terraform/openai init
mise exec -- terraform -chdir=terraform/openai output
cp -n sample/anthropic/.env.example sample/anthropic/.env
cp -n sample/openai/.env.example sample/openai/.env
```

両方の`.env`で`GCP_IMPERSONATE_SERVICE_ACCOUNT`にbackendの出力`inference_service_account_email`を指定します。推論には`inference_impersonator_email`に指定したアカウントを使います。

各ディレクトリの`terraform output`を次のように`.env`に設定します。

| ファイル                | 環境変数                       | 各ディレクトリのterraform output |
| ----------------------- | ------------------------------ | -------------------------------- |
| `sample/anthropic/.env` | `ANTHROPIC_ORGANIZATION_ID`    | `organization_id`                |
| 同上                    | `ANTHROPIC_WORKSPACE_ID`       | `workspace_id`                   |
| 同上                    | `ANTHROPIC_SERVICE_ACCOUNT_ID` | `service_account_id`             |
| 同上                    | `ANTHROPIC_FEDERATION_RULE_ID` | `federation_rule_id`             |
| `sample/openai/.env`    | `OPENAI_IDENTITY_PROVIDER_ID`  | `openai_identity_provider_id`    |
| 同上                    | `OPENAI_SERVICE_ACCOUNT_ID`    | `openai_service_account_id`      |

少し紛らわしいのですが`ANTHROPIC_FEDERATION_RULE_ID`に入れるのは今作った推論用のルールのIDです。途中で`tfaction-root.yaml`に書いた`ANTHROPIC_WIF_FEDERATION_RULE_ID`はGitHubが発行したトークンを受け付けるので、ここにGoogleのIDトークンを渡しても認証できません。

[Goの共通処理](https://github.com/hi120ki/ai-terraform-sample/blob/main/sample/internal/sampleapp/sampleapp.go)を見ると`IncludeEmail: true`を指定してGoogleのIDトークンを取得しています。先ほど両社のルールで`sub`に加えて`email`も一致することを条件にしたためです。[OpenAI](https://github.com/hi120ki/ai-terraform-sample/blob/main/sample/openai/main.go)と[Anthropic](https://github.com/hi120ki/ai-terraform-sample/blob/main/sample/anthropic/main.go)で同じサービスアカウントを使っていても`audience`が違うので、それぞれのAPIに合わせてトークンを取得します。

`.env`はコミットせず手元に置いておきます。以下のコマンドは実際にAPIを呼び出すので利用料金が発生します。

```bash
make sample-openai
make sample-anthropic
```

`make sample-run`でOpenAI、Anthropicの順に実行できます。

ここまで設定すると、手元のGoogleアカウントから推論用サービスアカウントを借りて両社のAPIを呼び出せます。途中でOpenAIのAdmin APIキーを発行しましたが、Goのコードを動かす人にそのキーを渡す場面はありません。

同じサービスアカウントで両社のモデルを使えるので、誰がそのアカウントを借りられるかは[Google CloudのIAM](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_service_account_iam_member.tf)で確認できます。両社の利用者を分けたい場合はここで推論用サービスアカウントを2つに分け、それぞれのメールアドレスと一意のIDを各社のルールに設定します。

## 今後対応してほしいこと

AnthropicにはRead Only Adminのような読み取り専用の組織ロールがほしいです。今回planとapplyでサービスアカウントを分けましたが、PRの差分を確認するだけでも組織の設定を変更できるトークンが発行されます。

OpenAIにはGitHub ActionsからWorkload Identity FederationでAdministration APIを呼び出し、そのままTerraformでProjectやサービスアカウントを管理できるようになってほしいです。ここも短期トークンにできるとSecret Managerへの登録やローテーションまで省けます。

## 参考

**サンプルコードとツール**

- [TerraformとGoのサンプル](https://github.com/hi120ki/ai-terraform-sample)
- [tfaction](https://github.com/suzuki-shunsuke/tfaction)

**GitHub ActionsとGoogle Cloud**

- [GitHub ActionsのOIDCクレーム](https://docs.github.com/en/actions/reference/security/oidc)
- [Reusable WorkflowでのOIDCの利用](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-with-reusable-workflows)
- [GitHub Environmentsとデプロイ保護ルール](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
- [Google Cloudのデプロイパイプライン向けWorkload Identity Federation](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)

**Anthropic**

- [Workload Identity Federation](https://platform.claude.com/docs/en/manage-claude/workload-identity-federation)
- [Workload Identity FederationでのAdmin APIの利用](https://platform.claude.com/docs/en/manage-claude/wif-admin-api)
- [Terraform Providerの認証](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/terraform/authentication)
- [開発者向けAPIキーの管理](https://platform.claude.com/docs/ja/manage-claude/api-keys)

**OpenAI**

- [Workload Identity Federation](https://developers.openai.com/api/docs/guides/workload-identity-federation)
- [GitHub ActionsからのWorkload Identity Federationの利用](https://developers.openai.com/api/docs/guides/workload-identity-federation/github-actions)
- [TerraformでのOpenAIリソース管理](https://developers.openai.com/api/docs/guides/terraform)
- [本番環境でのベストプラクティス](https://developers.openai.com/api/docs/guides/production-best-practices)
