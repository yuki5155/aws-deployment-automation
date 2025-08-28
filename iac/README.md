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

### 📡 環境ごとのドメイン構成

`ROOT_DOMAIN` を設定すると、以下の形式でドメインが自動生成されます：

#### Dev環境
- バックエンド: `devapi.{ROOT_DOMAIN}` (例: `devapi.yourdomain.com`)
- フロントエンド: `dev.{ROOT_DOMAIN}` (例: `dev.yourdomain.com`)

#### Stg環境
- バックエンド: `stgapi.{ROOT_DOMAIN}` (例: `stgapi.yourdomain.com`)
- フロントエンド: `stg.{ROOT_DOMAIN}` (例: `stg.yourdomain.com`)

#### Prod環境
- バックエンド: `api.{ROOT_DOMAIN}` (例: `api.yourdomain.com`)
- フロントエンド: `{ROOT_DOMAIN}` (例: `yourdomain.com`)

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

### カスタムドメイン設定
- `ROOT_DOMAIN`: ルートドメイン名（例: `yourdomain.com`）

環境変数 `ROOT_DOMAIN` を設定すると、各環境で以下のドメインが自動生成されます：
- Dev: バックエンド `devapi.yourdomain.com`, フロントエンド `dev.yourdomain.com`
- Stg: バックエンド `stgapi.yourdomain.com`, フロントエンド `stg.yourdomain.com`  
- Prod: バックエンド `api.yourdomain.com`, フロントエンド `yourdomain.com`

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