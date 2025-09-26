# Database Stack デプロイガイド

PostgreSQL Serverless (Aurora Serverless v2) とSecret Managerを含むデータベーススタックのデプロイ手順です。

## 概要

このスタックは以下のリソースを作成します：

- **Aurora Serverless v2 PostgreSQL クラスター**: コスト効率的なサーバーレスデータベース
- **Secret Manager**: データベース認証情報の安全な管理
- **Security Group**: データベースアクセス制御
- **Subnet Group**: データベース専用のプライベートサブネット

## デプロイ手順

### 1. ネットワークスタックの確認

データベーススタックはネットワークスタック（VPC）に依存しているため、先にネットワークスタックがデプロイされている必要があります：

```bash
# ネットワークスタックの確認
cdk list --app "npx ts-node bin/network.ts"

# ネットワークスタックのデプロイ（まだの場合）
cdk deploy --app "npx ts-node bin/network.ts"
```

### 2. データベーススタックのデプロイ

```bash
# プロジェクトディレクトリに移動
cd iac

# 依存関係をインストール
npm install

# TypeScriptコンパイル
npm run build

# データベーススタックのデプロイ
cdk deploy --app "npx ts-node bin/database.ts"
```

### 3. 環境別デプロイ例

```bash
# 開発環境（最小構成）
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/database.ts" \
  --context environment=dev \
  --context minCapacity=0.5 \
  --context maxCapacity=1 \
  --context autoPauseMinutes=15

# ステージング環境（バランス型）
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/database.ts" \
  --context environment=staging \
  --context minCapacity=0.5 \
  --context maxCapacity=2 \
  --context autoPauseMinutes=60

# 本番環境（高パフォーマンス）
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/database.ts" \
  --context environment=prod \
  --context minCapacity=1 \
  --context maxCapacity=8 \
  --context autoPauseMinutes=0
```

### 4. GitHub Actions経由でのデプロイ

```yaml
# .github/workflows/deploy-database.yml の例
- name: Deploy Database Stack
  run: |
    cd iac
    npm install
    npm run build
    cdk deploy --app "npx ts-node bin/database.ts" \
      --context environment=${{ github.event.inputs.environment || 'dev' }} \
      --context minCapacity=${{ github.event.inputs.minCapacity || '0.5' }} \
      --context maxCapacity=${{ github.event.inputs.maxCapacity || '2' }} \
      --context autoPauseMinutes=${{ github.event.inputs.autoPauseMinutes || '60' }} \
      --require-approval never
  env:
    PROJECT_NAME: ${{ secrets.PROJECT_NAME }}
    AWS_DEFAULT_REGION: ${{ secrets.AWS_REGION }}
```

## Aurora Serverlessキャパシティ設定

### デフォルト設定
- **最小キャパシティ**: 0.5 ACU
- **最大キャパシティ**: 2 ACU
- **オートポーズ**: 60分
- **バックアップ**: 開発環境は7日、本番環境は30日

### カスタマイズ例

```bash
# 開発環境（最小構成）
--context minCapacity=0.5 --context maxCapacity=1 --context autoPauseMinutes=15

# ステージング環境（バランス型）
--context minCapacity=0.5 --context maxCapacity=2 --context autoPauseMinutes=60

# 本番環境（高パフォーマンス）
--context minCapacity=1 --context maxCapacity=8 --context autoPauseMinutes=0
```

### ACU（Aurora Capacity Unit）とコスト
- **0.5 ACU**: 約$0.09/時間（東京リージョン）
- **1 ACU**: 約$0.18/時間
- **2 ACU**: 約$0.36/時間
- **オートポーズ**: 有効な場合、非アクティブ時は課金なし

## バックエンドとの統合

### パターン1: Aurora Serverless使用（推奨）

データベーススタック作成後、バックエンドスタックをデプロイすると自動的にデータベース接続情報が設定されます：

```bash
# バックエンドスタックのデプロイ（データベース設定付き）
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/backend.ts" \
  --context environment=dev
```

### パターン2: データベースなし

APIのみでデータベースを使用しない場合、何も指定せずにデプロイ：

```bash
# データベース設定なし
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/backend.ts" \
  --context environment=dev
```

### デプロイ順序

1. **ネットワークスタック** → 2. **データベーススタック** → 3. **バックエンドスタック**

```bash
# 1. ネットワーク
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/network.ts" --context environment=dev

# 2. データベース  
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/database.ts" --context environment=dev

# 3. バックエンド（自動的にDB設定を取得）
PROJECT_NAME=myapp cdk deploy --app "npx ts-node bin/backend.ts" --context environment=dev
```

バックエンドのECSタスクには以下の環境変数とシークレットが自動設定されます：

### 環境変数
- `POSTGRES_HOST`: データベースエンドポイント
- `POSTGRES_PORT`: データベースポート (5432)
- `POSTGRES_DB`: データベース名 (maindb)

### Secret Manager経由のシークレット
- `POSTGRES_USER`: データベースユーザー名
- `POSTGRES_PASSWORD`: データベースパスワード

## デプロイ後の確認

### 1. スタック情報の確認

```bash
# デプロイされたスタックの確認
aws cloudformation describe-stacks \
  --stack-name $PROJECT_NAME-dev-DatabaseStack \
  --query 'Stacks[0].Outputs'
```

### 2. シークレット情報の確認

```bash
# Secret Managerのシークレット確認
aws secretsmanager get-secret-value \
  --secret-id $PROJECT_NAME-dev-db-credentials \
  --query 'SecretString' --output text | jq .
```

### 3. データベース接続テスト

```bash
# バックエンドコンテナ内での接続テスト（バックエンドデプロイ後）
aws ecs execute-command \
  --cluster $PROJECT_NAME-dev-backend-cluster \
  --task {task-id} \
  --container fastapi-backend \
  --interactive \
  --command "/bin/bash"

# コンテナ内で接続テスト
psql -h $POSTGRES_HOST -p $POSTGRES_PORT -U $POSTGRES_USER -d $POSTGRES_DB
```

## トラブルシューティング

### VPC Lookup エラー
```bash
Error: Cannot retrieve value from context provider vpc-provider
```

**解決方法**: ネットワークスタックが先にデプロイされていることを確認してください。

### シークレット取得エラー
```bash
Error: User is not authorized to perform: secretsmanager:GetSecretValue
```

**解決方法**: ECSタスクロールにSecret Manager読み取り権限が設定されているか確認してください。

### 接続タイムアウト
```bash
Error: could not connect to server
```

**解決方法**: 
1. セキュリティグループでVPC内からのポート5432が許可されているか確認
2. サブネットがプライベートサブネットに配置されているか確認
3. Aurora Serverlessが起動するまで数分待機

## リソース削除

```bash
# データベーススタックの削除
cdk destroy --app "npx ts-node bin/database.ts"
```

**注意**: 本番環境では削除保護が有効になっているため、スナップショット作成後に削除されます。

## 参考情報

- [Aurora Serverless v2 料金](https://aws.amazon.com/jp/rds/aurora/pricing/)
- [Secret Manager 料金](https://aws.amazon.com/jp/secrets-manager/pricing/)
- [CDK Aurora Construct](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_rds.ServerlessCluster.html)
