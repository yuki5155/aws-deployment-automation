# フロントエンドデプロイメントガイド

このドキュメントでは、Vue.js アプリケーションのフロントエンドインフラストラクチャのデプロイ方法について説明します。

## 📋 概要

フロントエンドは以下のAWSサービスを使用して構築されます：

- **S3**: 静的ファイルホスティング
- **CloudFront**: CDN（コンテンツ配信ネットワーク）
- **Route53**: ドメイン管理（オプション）
- **ACM**: SSL証明書（オプション）

## 🏗️ アーキテクチャ

```
[ユーザー] → [Route53] → [CloudFront] → [S3 Bucket]
                ↓
          [ACM Certificate]
```

## 🚀 デプロイ方法

### 1. 環境変数の設定

必須の環境変数：
```bash
export AWS_REGION="ap-northeast-1"
```

オプションの環境変数（カスタムドメインを使用する場合）：
```bash
export ROOT_DOMAIN="your-domain.com"
```

### 🌐 環境ごとのドメイン構成

`ROOT_DOMAIN` を設定すると、環境ごとに以下のドメインが自動生成されます：

| 環境 | フロントエンドドメイン | バックエンドドメイン |
|------|----------------------|-------------------|
| Dev  | `dev.your-domain.com`  | `devapi.your-domain.com` |
| Stg  | `stg.your-domain.com`  | `stgapi.your-domain.com` |
| Prod | `your-domain.com`      | `api.your-domain.com`    |

> **🚀 完全自動化**: ルートドメインを指定するだけで、以下が自動で処理されます！
> - 環境ごとのサブドメイン自動生成
> - Route53ホストゾーンの自動検索・取得
> - SSL証明書の自動検索（us-east-1）
> - CloudFrontとRoute53の自動設定

### 2. ローカルデプロイ

#### スクリプトを使用したデプロイ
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
# 依存関係のインストール
npm install

# CDKプロジェクトのビルド
npm run build

# インフラストラクチャのデプロイ（ドメイン名のみで完全自動化）
ENVIRONMENT=dev COST_LEVEL=standard ROOT_DOMAIN=yourdomain.com npx cdk deploy --app "node bin/frontend.js"

# フロントエンドアプリケーションのビルドとデプロイ
cd ../frontend
npm install
npm run build
cd ../iac

# S3への静的ファイルアップロード（バケット名は自動取得）
aws s3 sync ../frontend/dist/ s3://your-bucket-name/ --delete

# CloudFrontキャッシュの無効化（ディストリビューションIDは自動取得）
aws cloudfront create-invalidation --distribution-id YOUR_DISTRIBUTION_ID --paths "/*"
```

### 3. GitHub Actionsを使用した自動デプロイ

#### 🚀 完全自動化機能

**✨ 自動で処理される内容:**
- Route53ホストゾーンの検索と取得
- SSL証明書の検索（us-east-1で自動）
- CloudFrontとRoute53の自動設定

**📋 必要な前提条件:**
- Route53にドメインのホストゾーンが存在すること
- IAMロールがRoute53とCertificate Managerの権限を持つこと

#### 🔧 GitHub Secrets設定

**必須のSecrets**
1. GitHubリポジトリの **Settings** → **Secrets and variables** → **Actions**
2. 以下のSecretsを追加：

| Secret名 | 値の例 | 説明 |
|----------|--------|------|
| `AWS_ROLE_TO_ASSUME` | `arn:aws:iam::123456789012:role/GitHubActionsRole-AutomationDeploy` | GitHub Actions用IAMロールARN |
| `AWS_REGION` | `ap-northeast-1` | AWSリージョン |

**オプションのSecrets**

| Secret名 | 値の例 | 説明 |
|----------|--------|------|
| `ROOT_DOMAIN` | `yourdomain.com` | ルートドメイン（環境ごとのサブドメインが自動生成される） |

> **🚀 完全自動化**: ドメイン名を指定するだけで、SSL証明書検索・Route53設定まで全て自動で処理されます！

#### 手動トリガー
1. GitHubのActionsタブに移動
2. "Deploy Frontend Stack"ワークフローを選択
3. "Run workflow"をクリック
4. パラメータを設定：
   - **Environment**: dev/stg/prod
   - **Action**: deploy/plan/diff/destroy
   - **Cost Level**: minimal/standard/high-availability
   - **Invalidate Cache**: true/false

#### 自動トリガー
以下のファイルがmainブランチにプッシュされると自動でデプロイされます：
- `frontend/**`
- `iac/lib/frontend-stack.ts`
- `iac/bin/frontend.ts`
- `.github/workflows/deploy-frontend.yml`

## ⚙️ 設定オプション

### コストレベル

#### Minimal（最小コスト）
- CloudFront Price Class: 100（北米・ヨーロッパのみ）
- IPv6: 無効
- S3バージョニング: 無効
- リソース削除ポリシー: DESTROY

#### Standard（標準）
- CloudFront Price Class: 200（アジアパシフィックも含む）
- IPv6: 有効
- S3バージョニング: 有効
- リソース削除ポリシー: RETAIN

#### High-Availability（高可用性）
- CloudFront Price Class: ALL（全リージョン）
- IPv6: 有効
- S3バージョニング: 有効
- リソース削除ポリシー: RETAIN

### 環境変数リファレンス

| 変数名 | 必須 | 説明 | 例 |
|--------|------|------|-----|
| `AWS_REGION` | ✅ | AWSリージョン | `ap-northeast-1` |
| `ENVIRONMENT` | ✅ | 環境名 | `dev`, `stg`, `prod` |
| `COST_LEVEL` | ✅ | コストレベル | `minimal`, `standard`, `high-availability` |
| `FRONTEND_DOMAIN_NAME` | ❌ | カスタムドメイン名 | `app.example.com` |

> **🚀 完全自動化**: ドメイン名を指定するだけで、Route53ホストゾーン検索・SSL証明書検索・DNS設定まで全て自動で処理されます！

## 🔍 トラブルシューティング

### よくある問題

#### 1. CDK Bootstrap エラー
```bash
# Bootstrap を実行
npx cdk bootstrap --app "node bin/frontend.js"
```

#### 2. S3バケット名の競合
- バケット名にはアカウントIDとリージョンが含まれているため、通常は競合しません
- エラーが発生した場合は、環境名を変更してください

#### 3. CloudFront配信エラー
- デプロイ後、CloudFrontの配信が完了するまで15-20分かかる場合があります
- `curl -I https://your-distribution-domain.cloudfront.net` でステータスを確認

#### 4. ドメイン設定エラー
- SSL証明書は **us-east-1** リージョンに存在する必要があります
- Route53のホストゾーンが正しく設定されているか確認してください
- 自動検出に失敗した場合は、CloudFrontデフォルトドメインにフォールバックします

### ログの確認

#### GitHub Actions
- Actionsタブでワークフローのログをチェック
- 各ジョブの詳細ログで問題を特定

#### AWS CloudFormation
```bash
# スタックイベントの確認
aws cloudformation describe-stack-events --stack-name dev-FrontendStack
```

#### CloudFront
```bash
# 配信ステータスの確認
aws cloudfront get-distribution --id YOUR_DISTRIBUTION_ID
```

## 🧹 リソースの削除

### 開発環境のリソース削除
```bash
./deploy-frontend.sh dev destroy minimal
```

### 手動での削除
```bash
ENVIRONMENT=dev npx cdk destroy --app "node bin/frontend.js" --force
```

**注意**: 本番環境のリソースを削除する前に、必要なデータのバックアップを取ってください。

## 📚 関連ドキュメント

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [Amazon S3 Static Website Hosting](https://docs.aws.amazon.com/AmazonS3/latest/userguide/WebsiteHosting.html)
- [Amazon CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [Vue.js Build Guide](https://vitejs.dev/guide/build.html)

## 🆘 サポート

問題が発生した場合は、以下の情報とともにイシューを作成してください：

1. 環境名（dev/stg/prod）
2. 実行したコマンド
3. エラーメッセージの全文
4. AWS地域
5. 使用しているNode.jsバージョン 