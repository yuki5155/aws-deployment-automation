# Infrastructure as Code (IaC)

このディレクトリには、automation-deploy-templateプロジェクトのAWSインフラストラクチャ定義が含まれています。

## 概要

- **ネットワークスタック**: VPC、サブネット、NATゲートウェイの設定
- **バックエンドスタック**: ECS Fargate、ALB、ECR、SSL/TLS証明書の設定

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
npx cdk deploy dev-BackendStack --app "node bin/backend.js" --context environment=dev --context domainName=backend.yourdomain.com

# 本番環境
npx cdk deploy prod-BackendStack --app "node bin/backend.js" --context environment=prod --context domainName=api.yourdomain.com
```

## コストレベル

### minimal
- パブリックサブネットのみ
- NATゲートウェイなし
- 最小コスト

### standard
- パブリック＋プライベートサブネット
- NATゲートウェイ x1
- バランス型

### high-availability
- パブリック＋プライベートサブネット
- NATゲートウェイ x2（各AZ）
- 高可用性

## 環境変数

- `ENVIRONMENT`: dev, stg, prod
- `COST_LEVEL`: minimal, standard, high-availability
- `DOMAIN_NAME`: SSL証明書用ドメイン名

## トラブルシューティング

### ビルドエラー
```bash
npm run clean
npm run build
```

### スタック削除
```bash
npx cdk destroy dev-BackendStack --app "node bin/backend.js"
npx cdk destroy dev-NetworkStack --app "node bin/network.js"
``` 