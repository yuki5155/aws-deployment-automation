# Infrastructure as Code (IaC)

このディレクトリには、automation-deploy-templateプロジェクトのAWSインフラストラクチャ定義が含まれています。

## 概要

- **ネットワークスタック**: VPC、サブネット、NATゲートウェイの設定
- **バックエンドスタック**: ECS Fargate、ALB、ECR、SSL/TLS証明書の設定
- **フロントエンドスタック**: S3、CloudFront、Route53、SSL証明書の設定

## 前提条件

- Node.js 18以上
- AWS CLI設定済み
- AWS CDK v2

## セットアップ

```bash
cd iac
npm install
npm run build
```

## GitHub Secrets設定

GitHub ActionsでのCI/CDデプロイを使用する場合、以下のSecretsを設定してください：

### 📋 必須のSecrets

| Secret名 | 説明 | 例 |
|----------|------|-----|
| `AWS_ROLE_TO_ASSUME` | GitHub Actions用IAMロールARN | `arn:aws:iam::123456789012:role/GitHubActionsRole-AutomationDeploy` |
| `AWS_REGION` | AWSリージョン | `ap-northeast-1` |

### 🔧 オプションのSecrets

| Secret名 | 説明 | 例 | 用途 |
|----------|------|-----|------|
| `ROOT_DOMAIN` | ルートドメイン名 | `yourdomain.com` | カスタムドメインでのデプロイ（環境ごとのサブドメインが自動生成される） |

> **重要**: `BACKEND_DOMAIN_NAME`や`FRONTEND_DOMAIN_NAME`は設定**しません**。
> `ROOT_DOMAIN`から自動的に生成されます。

### 📡 環境ごとのドメイン自動生成

`ROOT_DOMAIN` を設定すると、以下の形式でドメインが**自動生成**されます：

#### Dev環境
- バックエンド: `devapi.{ROOT_DOMAIN}` (例: `devapi.yourdomain.com`)
- フロントエンド: `dev.{ROOT_DOMAIN}` (例: `dev.yourdomain.com`)

#### Stg環境
- バックエンド: `stgapi.{ROOT_DOMAIN}` (例: `stgapi.yourdomain.com`)
- フロントエンド: `stg.{ROOT_DOMAIN}` (例: `stg.yourdomain.com`)

#### Prod環境
- バックエンド: `api.{ROOT_DOMAIN}` (例: `api.yourdomain.com`)
- フロントエンド: `{ROOT_DOMAIN}` (例: `yourdomain.com`)

### 🚫 設定不要なSecrets

以下のSecretsは**設定しないでください**（`ROOT_DOMAIN`から自動生成されます）：
- `BACKEND_DOMAIN_NAME` ❌
- `FRONTEND_DOMAIN_NAME` ❌
- `DOMAIN_NAME` ❌

### 🔄 CORS設定の自動化

`ROOT_DOMAIN`を設定すると、以下が自動的に設定されます：

#### バックエンド（ECS）の環境変数
```bash
# 自動生成される環境変数
CORS_IS_LOCAL=false                    # クラウド環境では常にfalse
CORS_DOMAINS=dev.yourdomain.com,stg.yourdomain.com,yourdomain.com  # 環境に応じて自動生成
CORS_ALLOW_CREDENTIALS=true
CORS_MAX_AGE=600
```

#### フロントエンド（ビルド時）の環境変数
```bash
# CDKのOutputとして提供される
VITE_BACKEND_DOMAIN=api.yourdomain.com  # 環境に応じて自動生成
VITE_IS_LOCAL=false                     # クラウド環境では常にfalse
VITE_BACKEND_PORT=                      # クラウド環境では空文字
```

### 🛠️ GitHub Secrets設定手順

1. GitHubリポジトリページで **Settings** タブをクリック
2. 左サイドバーの **Secrets and variables** → **Actions** をクリック
3. **New repository secret** ボタンをクリック
4. 上記のSecret名と値を一つずつ追加

### 📝 IAMロールの作成

GitHubActions用のIAMロールは、`iac/cloudformation/github-actions-role.yaml` を使用して作成できます：

```bash
# CloudFormationでIAMロールを作成
aws cloudformation create-stack \
  --stack-name github-actions-automation-deploy \
  --template-body file://iac/cloudformation/github-actions-role.yaml \
  --parameters \
    ParameterKey=GitHubOrganization,ParameterValue=YOUR_GITHUB_USERNAME \
    ParameterKey=GitHubRepository,ParameterValue=automation-deploy-template \
    ParameterKey=AllowedBranches,ParameterValue=main \
  --capabilities CAPABILITY_NAMED_IAM
```

作成されたロールのARNを `AWS_ROLE_TO_ASSUME` シークレットに設定してください。

## デプロイ

### 1. ネットワークスタックのデプロイ

```bash
# 開発環境（標準構成）
npx cdk deploy dev-NetworkStack --app "node bin/network.js" --context environment=dev --context costLevel=standard

# 本番環境（高可用性構成）
npx cdk deploy prod-NetworkStack --app "node bin/network.js" --context environment=prod --context costLevel=high-availability
```

### 2. バックエンドスタックのデプロイ

```bash
# 開発環境
npx cdk deploy dev-BackendStack --app "node bin/backend.js" --context environment=dev --context rootDomain=yourdomain.com

# 本番環境  
npx cdk deploy prod-BackendStack --app "node bin/backend.js" --context environment=prod --context rootDomain=yourdomain.com
```

> **注意**: `rootDomain`を指定すると、環境に応じて以下のように自動生成されます：
> - Dev: `devapi.yourdomain.com`
> - Prod: `api.yourdomain.com`

### 3. フロントエンドスタックのデプロイ

#### スクリプトを使用したデプロイ（推奨）
```bash
# 開発環境にデプロイ
./deploy-frontend.sh dev deploy standard

# ステージング環境にデプロイ
./deploy-frontend.sh stg deploy standard

# 本番環境にデプロイ（高可用性設定）
./deploy-frontend.sh prod deploy high-availability
```

#### 手動CDKデプロイ
```bash
# 開発環境
npx cdk deploy dev-FrontendStack --app "node bin/frontend.js" --context environment=dev --context rootDomain=yourdomain.com

# 本番環境
npx cdk deploy prod-FrontendStack --app "node bin/frontend.js" --context environment=prod --context rootDomain=yourdomain.com
```

> **注意**: `rootDomain`を指定すると、環境に応じて以下のように自動生成されます：
> - Dev: `dev.yourdomain.com`
> - Prod: `yourdomain.com`

> **🚀 完全自動化**: フロントエンドデプロイでは、ドメイン名を指定するだけでSSL証明書作成・Route53設定まで全て自動で処理されます！

詳細については [FRONTEND_DEPLOYMENT_README.md](./FRONTEND_DEPLOYMENT_README.md) を参照してください。

## コストレベル

### minimal
- パブリックサブネットのみ
- NATゲートウェイなし
- CloudFront Price Class: 100（北米・ヨーロッパのみ）
- 最小コスト

### standard
- パブリック＋プライベートサブネット
- NATゲートウェイ x1
- CloudFront Price Class: 200（アジアパシフィックも含む）
- バランス型

### high-availability
- パブリック＋プライベートサブネット
- NATゲートウェイ x2（各AZ）
- CloudFront Price Class: ALL（全リージョン）
- 高可用性

## 環境変数

### 共通
- `ENVIRONMENT`: dev, stg, prod
- `COST_LEVEL`: minimal, standard, high-availability
- `AWS_REGION`: ap-northeast-1

### バックエンド
- `ROOT_DOMAIN`: ルートドメイン名（オプション） - 環境ごとのバックエンドドメインが自動生成されます

### フロントエンド
- `ROOT_DOMAIN`: ルートドメイン名（オプション） - 環境ごとのフロントエンドドメインが自動生成されます

## トラブルシューティング

### ビルドエラー
```bash
npm run clean
npm run build
```

### スタック削除
```bash
# フロントエンドスタック削除
npx cdk destroy dev-FrontendStack --app "node bin/frontend.js"

# バックエンドスタック削除
npx cdk destroy dev-BackendStack --app "node bin/backend.js"

# ネットワークスタック削除（最後に削除）
npx cdk destroy dev-NetworkStack --app "node bin/network.js"
``` 