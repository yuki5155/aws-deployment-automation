# CloudFormation Templates

このディレクトリには、automation-deploy-templateプロジェクトで使用するCloudFormationテンプレートが含まれています。

## テンプレート一覧

### github-actions-role.yaml

GitHub Actions用のOIDCプロバイダーとIAMロールを作成するテンプレートです。

#### 機能
- GitHub用OIDCプロバイダーの作成（オプション）
- 適切な権限を持つIAMロールの作成
- ブランチレベルのアクセス制御
- 必要なAWSサービスへの権限設定

#### 含まれる権限
- CloudFormation: スタック管理
- EC2/VPC: ネットワークインフラ管理
- ECS: コンテナサービス管理
- ALB: ロードバランサー管理
- ECR: Docker Registry管理
- Route53: DNS管理
- ACM: SSL証明書管理
- CloudWatch Logs: ログ管理
- IAM: ロール・ポリシー管理
- S3: CDK Bootstrap用
- SSM: パラメータ管理
- Lambda: CDKカスタムリソース用

## デプロイ手順

### 1. テンプレートのダウンロード

```bash
# テンプレートファイルを確認
cat iac/cloudformation/github-actions-role.yaml
```

### 2. CloudFormationスタックのデプロイ

#### AWS CLIを使用

```bash
# パラメータを指定してデプロイ
aws cloudformation create-stack \
  --stack-name github-actions-automation-deploy \
  --template-body file://iac/cloudformation/github-actions-role.yaml \
  --parameters \
    ParameterKey=GitHubOrganization,ParameterValue=YOUR_GITHUB_USERNAME \
    ParameterKey=GitHubRepository,ParameterValue=automation-deploy-template \
    ParameterKey=AllowedBranches,ParameterValue=main \
    ParameterKey=RoleName,ParameterValue=GitHubActionsRole-AutomationDeploy \
    ParameterKey=CreateOIDCProvider,ParameterValue=true \
  --capabilities CAPABILITY_NAMED_IAM
```

#### AWS Management Consoleを使用

1. [CloudFormation Console](https://console.aws.amazon.com/cloudformation/) にアクセス
2. 「スタックの作成」をクリック
3. 「テンプレートファイルのアップロード」を選択
4. `iac/cloudformation/github-actions-role.yaml` をアップロード
5. パラメータを設定：
   - **GitHubOrganization**: あなたのGitHubユーザー名
   - **GitHubRepository**: `automation-deploy-template`
   - **AllowedBranches**: `main` (または `*` ですべてのブランチを許可)
   - **RoleName**: `GitHubActionsRole-AutomationDeploy`
   - **CreateOIDCProvider**: `true`
6. 「IAMリソースの作成を承認」をチェック
7. スタックを作成

### 3. 出力の確認

デプロイ完了後、「出力」タブで以下の値を確認：

- **RoleArn**: GitHub SecretsのAWS_ROLE_TO_ASSUMEに設定
- **ConfigurationInstructions**: 設定手順の詳細

### 4. GitHub Secretsの設定

CloudFormationの出力を使用して、GitHubリポジトリのSecretsを設定：

1. GitHubリポジトリの `Settings > Secrets and variables > Actions`
2. 以下のSecretsを追加：
   - `AWS_ROLE_TO_ASSUME`: 出力の **RoleArn** の値
   - `AWS_REGION`: デプロイしたリージョン（例: `ap-northeast-1`）
   - `ROOT_DOMAIN`: ルートドメイン（例: `yourdomain.com`）- 環境ごとのサブドメインが自動生成される

## パラメータ詳細

| パラメータ | 説明 | デフォルト値 | 例 |
|----------|------|-------------|-----|
| GitHubOrganization | GitHubユーザー名/組織名 | YOUR_GITHUB_USERNAME | `your-username` |
| GitHubRepository | リポジトリ名 | automation-deploy-template | `automation-deploy-template` |
| AllowedBranches | 許可するブランチパターン | * | `main`, `develop`, `feature/*` |
| RoleName | IAMロール名 | GitHubActionsRole-AutomationDeploy | 任意の名前 |
| CreateOIDCProvider | OIDCプロバイダー作成フラグ | true | `true` / `false` |
| ExistingOIDCProviderArn | 既存OIDC ARN | (空) | 既存のプロバイダーARN |

## トラブルシューティング

### スタック作成エラー

```bash
# スタック状態確認
aws cloudformation describe-stacks \
  --stack-name github-actions-automation-deploy

# イベント確認
aws cloudformation describe-stack-events \
  --stack-name github-actions-automation-deploy
```

### ロール作成エラー

- IAMロール名が既に存在する場合は、`RoleName`パラメータを変更
- `CAPABILITY_NAMED_IAM`権限が必要

### OIDC プロバイダーエラー

- 既にOIDCプロバイダーが存在する場合は、`CreateOIDCProvider=false`に設定
- `ExistingOIDCProviderArn`に既存のARNを指定

## スタック削除

```bash
# スタック削除
aws cloudformation delete-stack \
  --stack-name github-actions-automation-deploy
```

**注意**: スタックを削除すると、IAMロールとOIDCプロバイダーも削除されます。 