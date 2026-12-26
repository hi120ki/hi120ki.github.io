---
title: Workload Identity Federation for OpenAI and Anthropic with Terraform
description: "I used Terraform and GitHub Actions to set up keyless inference for OpenAI and Anthropic from Google Cloud. Here’s where I still needed an Admin API key and what a pull request can do with plan permissions."
authors: [hi120ki]
tags: [AI, Security, GitHub]
slug: posts/20261220
image: /img/2026-12-20/ogp.png
---

# Workload Identity Federation for OpenAI and Anthropic with Terraform

I wanted to call OpenAI and Anthropic models from a Google Cloud service account without managing API keys. I also wanted to use Terraform to create the OpenAI project and the Anthropic workspace. How should Terraform itself authenticate?

<!-- truncate -->

**[→ 日本語版 / Japanese version](https://hi120ki.github.io/ja/blog/posts/20261220/)**

GitHub, AWS, and a number of other services support Workload Identity Federation (WIF). This time I set up WIF on both OpenAI and Anthropic so I could use the same Google Cloud service account for inference.

I run Terraform from GitHub Actions. Opening a pull request runs `terraform plan` and merging it into `main` runs `terraform apply`.

I thought this would take care of all the API keys. It turns out that the two providers handle administrative access differently. Anthropic lets you use WIF for its Admin API as well, but Terraform still needs an Admin API key to manage OpenAI projects.

I'll walk through the [sample code](https://github.com/hi120ki/ai-terraform-sample) from the initial setup to calling both APIs from Go.

## Connecting GitHub Actions to Google Cloud

I drew the following diagram to show how authentication works when Terraform runs.

<img src={require("@site/static/img/2026-12-20/terraform-flow-en.png").default} alt="GitHub Actions authenticates to Google Cloud and Anthropic with OIDC and reads the OpenAI Admin API key from Secret Manager" width="698" />

If you follow the path to Anthropic's Admin API, Google Cloud doesn't come up at all. I started with Google Cloud because I use Cloud Storage to store Terraform state, including the IDs of the resources Terraform creates.

I use [tfaction](https://github.com/suzuki-shunsuke/tfaction) and keep separate state for each of these three directories.

- [terraform/backend](https://github.com/hi120ki/ai-terraform-sample/tree/main/terraform/backend) creates the Cloud Storage bucket for state, sets up WIF and IAM for GitHub Actions, and provisions the secrets in Secret Manager and the service account for inference.
- [terraform/anthropic](https://github.com/hi120ki/ai-terraform-sample/tree/main/terraform/anthropic) creates a workspace and sets up WIF for the Claude API.
- [terraform/openai](https://github.com/hi120ki/ai-terraform-sample/tree/main/terraform/openai) creates a project and sets up WIF for the OpenAI API.

The steps below create resources in Google Cloud. Here's what you'll need.

| Where                                                                                         | What to prepare                                                                                                                                                                                              |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [New GitHub repository](https://github.com/new)                                               | Choose the owner and repository name and set the visibility to **Private**. Click “Create repository” without adding a README, .gitignore, or license.                                                       |
| [New Google Cloud project](https://console.cloud.google.com/projectcreate)                    | Enter a project name, note the project ID, and click “Create.” Check the billing account under [Billing](https://console.cloud.google.com/billing). You'll need permission to enable APIs and configure IAM. |
| [Organization settings in Claude Console](https://platform.claude.com/settings/organization)  | Select the organization you want to manage. You'll create service accounts and federation rules as an organization admin.                                                                                    |
| [Admin keys in OpenAI Platform](https://platform.openai.com/settings/organization/admin-keys) | You'll need access to “Create new Admin key” in the target organization. We'll create the keys once we have somewhere to store them.                                                                         |

### Getting the GitHub and Google Cloud IDs

Install the [GitHub CLI](https://cli.github.com/) and the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) and reopen your terminal. Run `gh auth login` and select GitHub.com, HTTPS, and browser login. Then run `gcloud auth login` and select the Google account you use to manage the project.

From the directory where you extracted the sample ZIP, connect it to the empty repository you just created. For example, if the URL is `https://github.com/example-org/ai-terraform`, replace `OWNER/REPO` with `example-org/ai-terraform`. Replace `YOUR_PROJECT_ID` with your Google Cloud project ID.

```bash
git init -b main
git remote add origin https://github.com/OWNER/REPO.git
gh api repos/OWNER/REPO --jq '{repository: .full_name, repository_id: .id, owner: .owner.login, owner_id: .owner.id}'
gcloud projects describe YOUR_PROJECT_ID --format='yaml(projectId,projectNumber)'
```

Set the `default` for each variable in [terraform/backend/variable.tf](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/variable.tf) using the output below. Keep the numeric IDs as strings.

| Output field    | Terraform variable           | Used below as               |
| --------------- | ---------------------------- | --------------------------- |
| `repository`    | `github_repository`          | `OWNER/REPO`                |
| `repository_id` | `github_repository_id`       | `REPO_ID`                   |
| `owner`         | `github_repository_owner`    | `OWNER`                     |
| `owner_id`      | `github_repository_owner_id` | `OWNER_ID`                  |
| `projectId`     | `project_id`                 | Google Cloud project ID     |
| `projectNumber` | `project_number`             | Google Cloud project number |

In the same file, set `inference_impersonator_email` to the Google account email address of the person who will run the Go samples locally. This gives them access to models from both providers.

You'll need both the project ID and the project number. Here's an example with `my-ai-project` and `123456789012`.

| Setting                                                                                                                                                                                      | Example                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Bucket in `backend "gcs"` in all three `provider.tf` files and in `approved_backend` in the [Conftest policy](https://github.com/hi120ki/ai-terraform-sample/blob/main/policy/security.rego) | `my-ai-project-tfstate`                                                                        |
| `OPENAI_GSM_PROJECT_ID` in [tfaction-root.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/tfaction-root.yaml)                                                                 | `my-ai-project`                                                                                |
| `gcp_service_account` in the same file (plan for backend)                                                                                                                                    | `example-sa-0@my-ai-project.iam.gserviceaccount.com`                                           |
| `gcp_workload_identity_provider` in the same file                                                                                                                                            | `projects/123456789012/locations/global/workloadIdentityPools/github/providers/github-actions` |

The part before `@` is the `account_id` of the [Google Cloud service account](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_service_account.tf). Each directory has separate settings for plan and apply, so there are six places to update the email address and WIF provider. If you rename accounts like `example-sa-0`, update the Terraform resource definitions as well.

I included the bucket name in the policy so that a PR changing where Terraform stores state would fail the check. You can run the same checks locally as GitHub Actions does.

```bash
mise exec -- conftest verify
mise exec -- conftest test terraform/*/*.tf
```

The first command runs the [policy tests](https://github.com/hi120ki/ai-terraform-sample/blob/main/policy/security_test.rego) and the second checks the Terraform files. The policy also restricts `prefix` to three values, so leave the prefixes as `terraform/backend`, `terraform/anthropic`, and `terraform/openai`.

### Running Terraform from a workflow on main

How do we limit access to the `plan` workflow that runs on pull requests? GitHub Actions lets another workflow file use the same `name`. Even if we specify the file path, a pull request can change the file itself.

I put everything from authentication through running Terraform in a [reusable workflow](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-with-reusable-workflows). Here's how [plan.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/plan.yaml) calls it.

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

Even within the same repository, a relative path like `./.github/workflows/…` loads the workflow from the same commit as the caller. I specified the owner and repository so I could explicitly reference `@main`. Replace `hi120ki/ai-terraform-sample` with your own repository throughout the sample, including in [apply.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/apply.yaml) and [ghalint.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/ghalint.yaml).

The [Google Cloud WIF provider](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_iam_workload_identity_pool_provider.tf) checks two claims in the OIDC token signed by GitHub. Here's what they look like for PR #42 and for a push to `main`.

| Claim                                  | plan                                                                   | apply                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Caller (`workflow_ref`)                | `OWNER/REPO/.github/workflows/plan.yaml@refs/pull/42/merge`            | `OWNER/REPO/.github/workflows/apply.yaml@refs/heads/main`               |
| Reusable workflow (`job_workflow_ref`) | `OWNER/REPO/.github/workflows/workflow_call_plan.yaml@refs/heads/main` | `OWNER/REPO/.github/workflows/workflow_call_apply.yaml@refs/heads/main` |

The PR number changes on every pull request. For plan, I validate the format of `ref` and concatenate it with the workflow path to compare against `workflow_ref`. I also check the names and numeric IDs of the owner and repository, the event, and the target branch. The [IAM bindings](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_service_account_iam_member.tf) use the repository ID and event to control which service account the job can impersonate.

You might expect read access to be enough for plan. But when you run plan for OpenAI, for example, Terraform creates `terraform/openai/default.tflock` to lock the state and deletes it when it finishes. The [bucket IAM policy](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_storage_bucket_iam_member.tf) allows reads under `terraform/openai/` and limits writes to that one lock file. I use `for_each` with pairs of directory names and service accounts to do the same for the other two directories.

Since `@main` follows changes to `main`, use [branch and tag rules](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository) under Settings → Rules → Rulesets to restrict who can push directly to `main` or create a tag with the same name. Require reviews for changes to workflows and local actions as well.

If you push the entire sample to a new repository at once, apply will start before you've set up authentication. I put the reusable workflows for [plan](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_plan.yaml), [apply](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_apply.yaml), and [listing the targets](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_list.yaml) on `main` first. We'll add `plan.yaml` and `apply.yaml` after creating the backend locally and setting up access to both Admin APIs.

Only push these three files the first time.

```bash
git add .github/workflows/workflow_call_*.yaml
git commit -m "ci: add reusable Terraform workflows"
git push -u origin main
```

For an existing setup, switch the callers over first and then update the trust conditions in Google Cloud and Anthropic. Keep local access to manage the Google Cloud WIF configuration during the migration.

### Creating the backend locally for the first run

Terraform also creates the bucket that will hold its own state. For the first run, comment out just the `backend "gcs"` block in [terraform/backend/provider.tf](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/provider.tf).

Get credentials for Terraform and run apply locally. Check the project ID and bucket name in the plan before entering `yes`.

```bash
gcloud auth application-default login
mise exec -- terraform -chdir=terraform/backend init
mise exec -- terraform -chdir=terraform/backend apply
```

Once the bucket exists, uncomment the `backend "gcs"` block and move the local state to the bucket.

```bash
mise exec -- terraform -chdir=terraform/backend init -migrate-state
mise exec -- terraform -chdir=terraform/backend plan
mise exec -- terraform -chdir=terraform/backend output
```

Approve the state copy when prompted. The next plan should leave the resources you just created in place. Keep local state files and backups out of Git.

In both [Anthropic](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/variable.tf) and [OpenAI](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/variable.tf), set `gcp_inference_service_account_email` and `gcp_inference_service_account_unique_id` to the outputs `inference_service_account_email` and `inference_service_account_unique_id`, respectively. The unique ID is the `sub` claim in the ID token Google issues.

## Calling Anthropic's Admin API from GitHub Actions without an API key

Anthropic lets you call the Admin API by [setting the OAuth scope on a federation rule to `org:admin`](https://platform.claude.com/docs/en/manage-claude/wif-admin-api). Terraform itself will use that rule, so I created the initial GitHub Actions configuration in Claude Console.

### Creating service accounts and registering the issuer

Open [Service accounts](https://platform.claude.com/keys/service-accounts) in Claude Console. This time we're creating two accounts in the Anthropic organization for GitHub Actions to use. These are separate from the Google Cloud service accounts we created earlier.

1. Click “Create service account” and enter `terraform-anthropic-plan`.
2. Change the organization role from Developer to Admin. Select an existing workspace (I used `Default`) and click “Create service account.”
3. Repeat the same steps for `terraform-anthropic-apply`.

Next, open [Workload identity issuers](https://platform.claude.com/keys/workload-identity?tab=issuers) and click “Register issuer.” Set the name to `github-actions-ci` and the issuer to `https://token.actions.githubusercontent.com`. This URL is the issuer value in the token GitHub issues. Leave the JWKS source set to OIDC discovery and click “Register.” You only need to do this once since plan and apply use the same issuer.

<img src={require("@site/static/img/2026-12-20/claude-issuer-en.png").default} alt="Registering GitHub Actions as an issuer in Claude Console" width="713" />

<details>
<summary>View in Japanese</summary>

<img src={require("@site/static/img/2026-12-20/claude-issuer-ja.png").default} alt="Registering GitHub Actions as an issuer in Claude Console (Japanese)" width="713" />

</details>

One detail worth pointing out here is that **the service account for plan also has admin privileges**. I granted both accounts the Admin role in the organization. Separate accounts let me tell which operation used each one, but a token issued for plan can still change organization settings. Specifying a workspace ID doesn't limit the Admin API to that workspace.

### Distinguishing pull requests from pushes to main

Open [Workload identity rules](https://platform.claude.com/keys/workload-identity?tab=rules). For example, we want GitHub Actions to be able to use `terraform-anthropic-plan` only when running plan on a pull request in this repository.

Here's what the finished rules look like when you click their names. The redacted fields contain the owner and repository names and their respective numeric IDs.

<img src={require("@site/static/img/2026-12-20/claude-plan-en.png").default} alt="Plan rule with the pull_request condition, org:admin scope, and a one-hour token lifetime" width="556" />

<details>
<summary>View the plan rule in Japanese</summary>

<img src={require("@site/static/img/2026-12-20/claude-plan-ja.png").default} alt="Plan rule with the pull_request condition, org:admin scope, and a one-hour token lifetime (Japanese)" width="556" />

</details>

<details>
<summary>View the apply rule</summary>

<img src={require("@site/static/img/2026-12-20/claude-apply-en.png").default} alt="Apply rule restricted to pushes to refs/heads/main" width="556" />

</details>

<details>
<summary>View the apply rule in Japanese</summary>

<img src={require("@site/static/img/2026-12-20/claude-apply-ja.png").default} alt="Apply rule restricted to pushes to refs/heads/main (Japanese)" width="556" />

</details>

Click “New rule” and start with the plan column in the table below.

1. Under Basic information, enter the rule name and select `github-actions-ci` as the issuer.
2. Select pattern matching and enter the subject pattern. Under Additional claim conditions, add one row per claim starting with `repository_id`. For example, enter `event_name` as the claim key and `pull_request` as the expected value. Use “Add claim” for each additional row and skip entries marked “Omit.”
3. Enter `https://api.anthropic.com` as the expected audience and select `terraform-anthropic-plan` as the target service account.
4. Under Authorization, enable the rule for all workspaces and change the OAuth scope from the default `workspace:developer` to `org:admin`. Leave the token lifetime at one hour.
5. Click “Create rule.” Repeat the steps using the apply column and select `terraform-anthropic-apply` as the target.

Replace `OWNER` and `REPO` with the owner and repository names and `OWNER_ID` and `REPO_ID` with the numeric IDs from earlier. For example, if the owner is `example-org` (ID `123`) and the repository is `ai-terraform` (ID `456`), the subject for plan is `repo:example-org@123/ai-terraform@456:pull_request`.

| Setting               | plan                                                                   | apply                                                                   |
| --------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Rule name             | `gha-terraform-anthropic-plan`                                         | `gha-terraform-anthropic-apply`                                         |
| Target                | `terraform-anthropic-plan`                                             | `terraform-anthropic-apply`                                             |
| Subject pattern       | `repo:OWNER@OWNER_ID/REPO@REPO_ID:pull_request`                        | `repo:OWNER@OWNER_ID/REPO@REPO_ID:ref:refs/heads/main`                  |
| `repository_id`       | `REPO_ID`                                                              | `REPO_ID`                                                               |
| `repository_owner_id` | `OWNER_ID`                                                             | `OWNER_ID`                                                              |
| `event_name`          | `pull_request`                                                         | `push`                                                                  |
| `workflow`            | `plan`                                                                 | Omit                                                                    |
| `ref`                 | Omit                                                                   | `refs/heads/main`                                                       |
| `workflow_ref`        | Omit                                                                   | `OWNER/REPO/.github/workflows/apply.yaml@refs/heads/main`               |
| `job_workflow_ref`    | `OWNER/REPO/.github/workflows/workflow_call_plan.yaml@refs/heads/main` | `OWNER/REPO/.github/workflows/workflow_call_apply.yaml@refs/heads/main` |

Anthropic verifies the GitHub token directly, so the conditions we set in Google Cloud don't apply here. Add `job_workflow_ref` to both rules. For plan, the rule checks `workflow` and the reusable workflow itself checks both the caller's path and the PR ref.

The `@` and numeric IDs in the subject come from [GitHub's immutable subject claims](https://docs.github.com/en/actions/reference/security/oidc). The value of `sub` depends on the repository settings and whether the job uses a GitHub environment. If the pattern doesn't match, compare it with the actual job's `sub` before changing the rule. Avoid broadening the pattern with wildcards and keep the token itself out of the logs.

### How much can we trust the code in a PR?

Using `@main` determines which version of the reusable workflow runs. The plan job still checks out the result of merging the PR, so the Terraform configuration and providers run with that job's permissions. I exclude PRs from forks and stop the job before authentication if a PR changes workflows or tfaction settings together with Terraform code. I merge CI changes first in a separate PR.

I didn't use GitHub environments here. This setup assumes that anyone who can create a branch in the repository is trusted with admin access. I don't grant administrative access through WIF to the public sample repository, which accepts external PRs.

To require approval before plan, configure required reviewers in the [GitHub environment protection rules](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) and add `environment: terraform-plan` to the job in the reusable workflow. Availability depends on your GitHub plan and repository visibility. This changes the end of `sub` from `:pull_request` to `:environment:terraform-plan`, so update the subject pattern in Anthropic as well. To require the environment in Google Cloud, check `assertion.environment` in the attribute condition for plan.

### Passing the rule IDs to tfaction

In [tfaction-root.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/tfaction-root.yaml), set `terraform_plan_config.env` under `terraform/anthropic` as shown below. For `terraform_apply_config.env`, use the rule ID and service account ID for apply.

```yaml
env:
  ANTHROPIC_WIF_ENABLED: "true"
  ANTHROPIC_WIF_ORGANIZATION_ID: "<organization UUID>"
  ANTHROPIC_WIF_FEDERATION_RULE_ID: "<plan rule ID>"
  ANTHROPIC_WIF_SERVICE_ACCOUNT_ID: "<plan service account ID>"
  ANTHROPIC_WIF_WORKSPACE_ID: "<existing workspace ID>"
```

Replace each placeholder, including `<` and `>`, with the value from Claude Console. Keep the double quotes.

| Where to find the value                                                                                 | Where to use it                                                                                                                                                  | plan and apply     |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Organization ID in [Organization settings](https://platform.claude.com/settings/organization)           | `ANTHROPIC_WIF_ORGANIZATION_ID` and `organization_id` in [variable.tf](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/variable.tf) | Same ID            |
| ID of the existing `Default` workspace in [Workspaces](https://platform.claude.com/settings/workspaces) | `ANTHROPIC_WIF_WORKSPACE_ID`                                                                                                                                     | Same ID            |
| ID from [Rules](https://platform.claude.com/keys/workload-identity?tab=rules) (starts with `fdrl_`)     | `ANTHROPIC_WIF_FEDERATION_RULE_ID`                                                                                                                               | ID of each rule    |
| ID from [Service accounts](https://platform.claude.com/keys/service-accounts) (starts with `svac_`)     | `ANTHROPIC_WIF_SERVICE_ACCOUNT_ID`                                                                                                                               | ID of each account |

We use an existing workspace here because Terraform hasn't created the workspace for inference yet.

With `id-token: write` on the GitHub Actions job, [the composite action I wrote](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/actions/anthropic-wif-auth/action.yaml) fetches an OIDC token from GitHub and writes the token and a `ci` profile to the runner's temporary directory. The [Anthropic Terraform provider](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/terraform/authentication) uses this profile to authenticate.

## Getting the OpenAI Admin API key from Secret Manager

OpenAI also supports [WIF from GitHub Actions](https://developers.openai.com/api/docs/guides/workload-identity-federation/github-actions). The service account you authenticate as belongs to a project, though. Since I want Terraform to create the project itself, I need an Admin API key for the [Administration API used by the official Terraform provider](https://developers.openai.com/api/docs/guides/terraform).

I already had Google Cloud credentials for accessing Terraform state, so I used the same credentials to fetch the key from Secret Manager.

### Creating OpenAI Admin API keys and storing them in Secret Manager

In Google Cloud [Secret Manager](https://console.cloud.google.com/security/secret-manager), select the project where you created the backend.

In [Admin keys on OpenAI Platform](https://platform.openai.com/settings/organization/admin-keys), create one key for plan and one for apply. Store each key in Secret Manager as you go.

1. Click “Create new Admin key” and enter `terraform-plan` for `Name`.
2. Choose an expiration date and select **Read only** under `Permissions`.
3. Click “Create admin key” and copy the value. Leave this screen open until you've saved the key in Secret Manager.

<img src={require("@site/static/img/2026-12-20/openai-admin-en.png").default} alt="Read only permissions for the OpenAI Admin API key" width="444" />

<details>
<summary>View in Japanese</summary>

<img src={require("@site/static/img/2026-12-20/openai-admin-ja.png").default} alt="Read only permissions for the OpenAI Admin API key (Japanese)" width="444" />

</details>

Back in Google Cloud, Terraform has created the [secret resources](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_secret_manager_secret.tf) in the backend. We still need to add the first version of each secret.

1. In [Secret Manager](https://console.cloud.google.com/security/secret-manager), open the three-dot menu at the right of **`openai-admin-read-key`** and select “Add new version.”
2. Paste the key into “Secret value” and click “Add new version.” Leave out the quotes and `OPENAI_ADMIN_KEY=`.
3. Once the new version is enabled, close the key creation screen.
4. Go back to [Admin keys](https://platform.openai.com/settings/organization/admin-keys) and create a second key named `terraform-apply`. Terraform uses this key to create and update projects, roles, service accounts, and WIF settings. Work with your organization admin to grant the necessary write permissions. Follow the same steps to store this key in **`openai-admin-key`**.

Be careful where you put the apply key. If you save it in the secret for plan, the pull request job gets write access. The only place to paste the key is the “Secret value” field. Keep it out of `.env`, Terraform files, and GitHub comments.

| tfaction setting         | Secret name             | Google Cloud service account with read access (Terraform resource name) |
| ------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| `terraform_plan_config`  | `openai-admin-read-key` | `terraform_openai_plan`                                                 |
| `terraform_apply_config` | `openai-admin-key`      | `terraform_openai_apply`                                                |

<img src={require("@site/static/img/2026-12-20/secret-manager-en.png").default} alt="Separate secrets for plan and apply in Secret Manager" width="527" />

<details>
<summary>View in Japanese</summary>

<img src={require("@site/static/img/2026-12-20/secret-manager-ja.png").default} alt="Separate secrets for plan and apply in Secret Manager (Japanese)" width="527" />

</details>

The [IAM bindings on each secret](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_secret_manager_secret_iam_member.tf) grant `roles/secretmanager.secretAccessor` to the corresponding service account. In the `terraform/openai` section of [tfaction-root.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/tfaction-root.yaml), set `OPENAI_GSM_SECRET_ID` to the secret name in the table.

If you look at the [plan workflow](https://github.com/hi120ki/ai-terraform-sample/blob/main/.github/workflows/workflow_call_plan.yaml), it calls `google-github-actions/get-secretmanager-secrets` after `terraform init` and linting. It passes the value to the next step, Plan, as an environment variable. Apply works the same way.

```yaml
env:
  OPENAI_ADMIN_KEY: ${{ steps.openai.outputs.admin_key }}
```

This keeps the Admin API key out of GitHub's secret store, but the running job still has access to it. To rotate the key, add a new version in Secret Manager and make sure the job is using it before disabling the old key in OpenAI.

## Setting up WIF for inference with Terraform

Terraform can now call both providers' Admin APIs. The first run takes a little more work than opening a single PR.

For example, apart from a comment, [terraform/openai/tfaction.yaml](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/tfaction.yaml) contains only `{}`. That's enough for tfaction to recognize the directory as a Terraform target. Since we set up CI to reject changes to CI configuration and Terraform in the same PR, adding this file alongside the `.tf` files would stop the job before authentication.

I split the initial setup into three PRs and merged them in order.

### First PR — Set up the environment

Start with the `terraform/backend` configuration you applied locally and the CI configuration. In `terraform/anthropic` and `terraform/openai`, add only `tfaction.yaml`. Before committing, check that you haven't staged any `.env` files, state files, backups, or key values.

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

At this point there's no workflow calling plan yet.

### Second PR — Enable GitHub Actions

```bash
git switch main
git pull --ff-only
git switch -c setup/workflows
git add .github/workflows/plan.yaml .github/workflows/apply.yaml .github/workflows/actions.lock
git commit -m "ci: enable plan and apply"
git push -u origin setup/workflows
gh pr create --base main --fill
```

This PR doesn't change any Terraform files, so after the merge only `list` runs and `apply` is skipped.

### Third PR — Create the project and workspace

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

GitHub Actions posts the plans for Anthropic and OpenAI as comments on the PR. If the first plan includes deletions or replacements, check the target organization and state location before merging.

Here are the authentication conditions and permissions for the inference service account.

| Setting                  | [Anthropic rule](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/anthropic_federation_rule.tf) | [OpenAI rule](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/openai_workload_identity_federation_rule.tf) |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Target                   | `gcp-inference` workspace                                                                                                   | `gcp-inference` project                                                                                                              |
| Google ID token audience | `https://api.anthropic.com`                                                                                                 | `https://api.openai.com/v1`                                                                                                          |
| Claims that must match   | `sub` and `email`                                                                                                           | `sub` and `email`                                                                                                                    |
| Inference permission     | `workspace:inference`                                                                                                       | `api.model.request`                                                                                                                  |

Once you merge into `main` and apply finishes, you'll see `gcp-inference` under both [Projects in OpenAI](https://platform.openai.com/settings/organization/projects) and [Workspaces in Claude Console](https://platform.claude.com/settings/workspaces). The [rules in Claude Console](https://platform.claude.com/keys/workload-identity?tab=rules) now include a rule for inference with Google as the issuer. Tokens issued under this rule last 10 minutes.

<img src={require("@site/static/img/2026-12-20/claude-rules-en.png").default} alt="Two rules for GitHub Actions and one for inference from Google Cloud in Claude Console" width="841" />

<details>
<summary>View in Japanese</summary>

<img src={require("@site/static/img/2026-12-20/claude-rules-ja.png").default} alt="Two rules for GitHub Actions and one for inference from Google Cloud in Claude Console (Japanese)" width="841" />

</details>

Looking at the three rules side by side, you can see that the two rules I created manually use `github-actions-ci` as the issuer, while `gcp-inference`, which Terraform created, uses `gcp`.

## Disabling API key creation after setting up WIF

Even with WIF in place, if anyone can open the console and create an API key that never expires, we're back to managing API keys. I checked both consoles on December 18, 2026, to see how to disable new API keys once all inference goes through WIF.

The slightly confusing part is that you turn the setting **off** in Anthropic and **on** in OpenAI to do the same thing.

| Scope                         | Where to find it                                                                                                        | Setting                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Entire Anthropic organization | [Security in Claude Console](https://platform.claude.com/settings/security) → Policies                                  | Turn **off** “Allow creation of new API keys.”                                          |
| One OpenAI project            | [Projects](https://platform.openai.com/settings/organization/projects) → `gcp-inference` → General → API key governance | Turn **on** “Disable all new API key creation” and click Save.                          |
| All OpenAI projects           | [Organization settings → General](https://platform.openai.com/settings/organization/general) → API key governance       | Turn **on** the same setting and click Save only if none of the projects need new keys. |

OpenAI has the same setting for `Default project` as well. If other projects still issue keys, you can start with just `gcp-inference`. On Anthropic, the setting I found applied to the entire organization. When I turned it off, the console indicated that creating [admin keys](https://platform.claude.com/keys/admin-keys) was also disabled. Check how this affects other teams' key rotation before changing it.

**Existing keys keep working after you disable key creation.** Review where each key is used and when it expires in [Claude Console](https://platform.claude.com/keys/api-keys) and [OpenAI Platform](https://platform.openai.com/settings/organization/api-keys). Once the applications work with WIF, revoke the old keys. Terraform still needs the OpenAI Admin API keys we created earlier.

If you need a temporary key for a week of testing, for example, set it to expire within seven days. [Anthropic offers a seven-day option when you create a key](https://platform.claude.com/docs/ja/manage-claude/api-keys). [OpenAI lets you set a maximum lifetime for an organization or project](https://developers.openai.com/api/docs/guides/production-best-practices). Setting an expiration date on one key and enforcing a limit for everyone are two separate controls.

Version 2.4.0 of the [OpenAI provider](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/openai/.terraform.lock.hcl) I used supports `openai_organization_api_key_settings`. It controls whether users can create personally owned project keys and service account keys across the organization. In version 0.3.0 of the [Anthropic provider](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/anthropic/.terraform.lock.hcl), I couldn't find a setting in `anthropic_workspace` to limit key lifetimes. The sample leaves organization-wide settings unchanged.

I also looked at access to external tools. Sending a single text prompt as we do here doesn't require web search or MCP. You can turn off features your organization doesn't use in [Claude Console](https://platform.claude.com/settings/capabilities) and use [Hosted tools in OpenAI](https://platform.openai.com/settings/organization/data-controls/hosted-tools) to allow only the projects that need tools in the Responses API.

## Calling both APIs from Go with the same Google Cloud service account

Compare this with the first diagram. GitHub Actions is out of the picture, and so is the step that fetches the OpenAI Admin API key.

<img src={require("@site/static/img/2026-12-20/inference-flow-en.png").default} alt="The Go samples exchange Google ID tokens for short-lived Anthropic and OpenAI tokens" width="460" />

Once `apply` succeeds in GitHub Actions after the third PR, run `git switch main` and `git pull --ff-only` locally. Use an account that can read Terraform state to get the resource IDs and prepare the `.env` files for the [Go samples](https://github.com/hi120ki/ai-terraform-sample/tree/main/sample).

```bash
mise exec -- terraform -chdir=terraform/anthropic init
mise exec -- terraform -chdir=terraform/anthropic output
mise exec -- terraform -chdir=terraform/openai init
mise exec -- terraform -chdir=terraform/openai output
cp -n sample/anthropic/.env.example sample/anthropic/.env
cp -n sample/openai/.env.example sample/openai/.env
```

In both `.env` files, set `GCP_IMPERSONATE_SERVICE_ACCOUNT` to the backend output `inference_service_account_email`. Run the samples as the user you specified in `inference_impersonator_email`.

Use `terraform output` in each directory to set the following environment variables.

| File                    | Environment variable           | Terraform output              |
| ----------------------- | ------------------------------ | ----------------------------- |
| `sample/anthropic/.env` | `ANTHROPIC_ORGANIZATION_ID`    | `organization_id`             |
| `sample/anthropic/.env` | `ANTHROPIC_WORKSPACE_ID`       | `workspace_id`                |
| `sample/anthropic/.env` | `ANTHROPIC_SERVICE_ACCOUNT_ID` | `service_account_id`          |
| `sample/anthropic/.env` | `ANTHROPIC_FEDERATION_RULE_ID` | `federation_rule_id`          |
| `sample/openai/.env`    | `OPENAI_IDENTITY_PROVIDER_ID`  | `openai_identity_provider_id` |
| `sample/openai/.env`    | `OPENAI_SERVICE_ACCOUNT_ID`    | `openai_service_account_id`   |

The two Anthropic rule IDs are easy to mix up. `ANTHROPIC_FEDERATION_RULE_ID` takes the ID of the inference rule Terraform just created. The rule we specified earlier in `tfaction-root.yaml` as `ANTHROPIC_WIF_FEDERATION_RULE_ID` expects a token issued by GitHub, so a Google ID token won't work there.

The [shared Go code](https://github.com/hi120ki/ai-terraform-sample/blob/main/sample/internal/sampleapp/sampleapp.go) sets `IncludeEmail: true` when requesting an ID token from Google because both rules check `email` as well as `sub`. Even though [OpenAI](https://github.com/hi120ki/ai-terraform-sample/blob/main/sample/openai/main.go) and [Anthropic](https://github.com/hi120ki/ai-terraform-sample/blob/main/sample/anthropic/main.go) use the same service account, the `audience` differs, so the code requests a separate token for each API.

Keep the `.env` files local and out of Git. The following commands make live API calls and incur charges.

```bash
make sample-openai
make sample-anthropic
```

You can also run `make sample-run` to call OpenAI and then Anthropic.

I can now use my Google account to impersonate the inference service account and call both APIs locally. I did have to create OpenAI Admin API keys along the way, but I never have to give those keys to anyone running the Go code.

Since a single service account has access to both providers, [Google Cloud IAM](https://github.com/hi120ki/ai-terraform-sample/blob/main/terraform/backend/google_service_account_iam_member.tf) tells you who can impersonate it and use both. If different teams need access to different providers, create two service accounts and put each account's email address and unique ID in the corresponding provider's rule.

## What I'd like to see next

I'd like Anthropic to add a read-only organization role along the lines of Read Only Admin. I separated the service accounts for plan and apply, but even reviewing the diff on a PR still involves issuing a token that can change organization settings.

For OpenAI, I'd like to be able to call the Administration API from GitHub Actions using Workload Identity Federation and manage projects and service accounts directly with Terraform. With short-lived tokens here as well, I could skip storing and rotating keys in Secret Manager altogether.

## References

**Sample code and tools**

- [Terraform and Go samples](https://github.com/hi120ki/ai-terraform-sample)
- [tfaction](https://github.com/suzuki-shunsuke/tfaction)

**GitHub Actions and Google Cloud**

- [OIDC claims in GitHub Actions](https://docs.github.com/en/actions/reference/security/oidc)
- [Using OIDC with reusable workflows](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-with-reusable-workflows)
- [GitHub environments and deployment protection rules](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
- [Workload Identity Federation for deployment pipelines on Google Cloud](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)

**Anthropic**

- [Workload Identity Federation](https://platform.claude.com/docs/en/manage-claude/workload-identity-federation)
- [Using Workload Identity Federation with the Admin API](https://platform.claude.com/docs/en/manage-claude/wif-admin-api)
- [Terraform provider authentication](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/terraform/authentication)
- [Managing developer API keys](https://platform.claude.com/docs/en/manage-claude/api-keys)

**OpenAI**

- [Workload Identity Federation](https://developers.openai.com/api/docs/guides/workload-identity-federation)
- [Using Workload Identity Federation with GitHub Actions](https://developers.openai.com/api/docs/guides/workload-identity-federation/github-actions)
- [Managing OpenAI resources with Terraform](https://developers.openai.com/api/docs/guides/terraform)
- [Production best practices](https://developers.openai.com/api/docs/guides/production-best-practices)
