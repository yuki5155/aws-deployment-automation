# 🚀 ワークフロー使用ガイド

バックエンドのデプロイワークフローが2つに分離されました。この分離により、ECRビルドとECSデプロイの判定が安定し、より確実なデプロイが可能になります。

## 📋 ワークフロー概要

### 1. 🏗️ Build Backend Image
**目的**: DockerイメージをビルドしてECRにプッシュ  
**ファイル**: `.github/workflows/build-backend-image.yml`

### 2. 🚀 Deploy Backend Stack  
**目的**: ECSインフラストラクチャのデプロイとサービス管理  
**ファイル**: `.github/workflows/deploy-backend.yml`

## 🔄 デプロイフロー

### 初回デプロイ

```mermaid
graph TD
    A[Deploy Backend Stack] --> B[ECRリポジトリ作成]
    B --> C[Build Backend Image] 
    C --> D[ECRにプッシュ]
    D --> E[Deploy Backend Stack]
    E --> F[ECSサービス作成]
    F --> G[マイグレーション実行]
```

### 通常のデプロイ

```mermaid
graph TD
    A[Build Backend Image] --> B[ECRにプッシュ]
    B --> C[Deploy Backend Stack]
    C --> D[ECSサービス更新]
    D --> E[マイグレーション実行]
```

## 📚 詳細な使用方法

### ステップ1: インフラストラクチャの作成

**初回のみ実行**：ECRリポジトリとネットワークリソースを作成

1. **Deploy Backend Stack** ワークフローを実行
   - Environment: `dev` / `stg` / `prod`
   - Action: `deploy`
   - その他パラメータはデフォルト値を使用

この段階では：
- ✅ ECRリポジトリが作成される
- ✅ VPCエンドポイント（Secrets Manager用）が作成される
- ❌ ECSサービスは作成されない（イメージがないため）

### ステップ2: イメージのビルドとプッシュ

1. **Build Backend Image** ワークフローを実行
   - Environment: `dev` / `stg` / `prod`
   - Run tests: `true`（推奨）
   - Image tag: 空白（自動でSHA+latestが付与）

この段階では：
- ✅ アプリケーションテストが実行される
- ✅ Dockerイメージがビルドされる
- ✅ ECRにプッシュされる（SHA + latest タグ）

### ステップ3: ECSサービスのデプロイ

1. **Deploy Backend Stack** ワークフローを再実行
   - Environment: 同じ環境を選択
   - Action: `deploy`
   - Image tag: `latest`（デフォルト）

この段階では：
- ✅ ECSサービスが作成される
- ✅ ALBとターゲットグループが設定される
- ✅ データベースマイグレーションが実行される

## 🔧 運用時の使用パターン

### パターン1: コード変更後のデプロイ

```bash
1. Build Backend Image（新しいコードでイメージビルド）
2. Deploy Backend Stack（update_only = true）
```

### パターン2: インフラ設定変更

```bash
1. Deploy Backend Stack（action = deploy, force_recreate = true）
```

### パターン3: 緊急時のロールバック

```bash
1. Deploy Backend Stack（image_tag = 以前のタグ, update_only = true）
```

## 📋 ワークフローパラメータ

### Build Backend Image

| パラメータ | 説明 | デフォルト | 例 |
|------------|------|------------|-----|
| `environment` | デプロイ環境 | `dev` | `dev`, `stg`, `prod` |
| `image_tag` | カスタムタグ | 空（SHA使用） | `v1.0.0` |
| `run_tests` | テスト実行 | `true` | `true`, `false` |

### Deploy Backend Stack

| パラメータ | 説明 | デフォルト | 例 |
|------------|------|------------|-----|
| `environment` | デプロイ環境 | `dev` | `dev`, `stg`, `prod` |
| `action` | 実行アクション | `deploy` | `plan`, `diff`, `deploy`, `destroy` |
| `update_only` | サービス更新のみ | `false` | `true`, `false` |
| `image_tag` | 使用するイメージタグ | `latest` | `latest`, `v1.0.0` |
| `container_port` | コンテナポート | `8000` | `8000`, `8080` |
| `cpu` | CPU単位 | `256` | `256`, `512` |
| `memory` | メモリ(MiB) | `512` | `512`, `1024` |
| `desired_count` | タスク数 | `1` | `1`, `2`, `3` |
| `force_recreate` | 強制再作成 | `false` | `true`, `false` |

## 🚨 トラブルシューティング

### ECRリポジトリが見つからない

**エラー**: `ECR repository not found in stack outputs`

**解決方法**:
1. `Deploy Backend Stack`でインフラを先にデプロイ
2. その後`Build Backend Image`を実行

### イメージが見つからない

**エラー**: `Image not found: xxx.dkr.ecr.xxx.amazonaws.com/xxx:latest`

**解決方法**:
1. `Build Backend Image`でイメージをビルド・プッシュ
2. その後`Deploy Backend Stack`を実行

### VPCエンドポイントエラー

**エラー**: `context deadline exceeded`

**解決方法**:
1. `Deploy Backend Stack`でVPCエンドポイントを作成
2. ネットワークスタックが正しくデプロイされていることを確認

## 💡 ベストプラクティス

### 1. 環境分離
- 各環境で個別にワークフローを実行
- 本番環境では`production`環境保護を活用

### 2. イメージタグ管理
- 開発: `latest`タグを使用
- 本番: 具体的なバージョンタグを使用（例: `v1.0.0`）

### 3. デプロイ順序
1. ネットワークスタック → データベーススタック → バックエンドスタック（初回）
2. イメージビルド → ECSデプロイ（通常運用）

### 4. モニタリング
- CloudWatchでECSタスクの状態を監視
- ALBのヘルスチェックを確認
- データベース接続状況を監視

## 🔄 自動化の設定

### プッシュ時の自動ビルド

```yaml
# .github/workflows/build-backend-image.yml
on:
  push:
    branches:
      - main        # → prod環境
      - develop     # → stg環境
    paths:
      - 'backend/**'
```

### PR時の自動テスト

```yaml
# 別途作成可能
on:
  pull_request:
    paths:
      - 'backend/**'
```

## 📞 サポート

問題が発生した場合：

1. **ワークフロー実行ログ**を確認
2. **CloudFormationスタック**の状態を確認  
3. **ECSタスクログ**を確認
4. **このガイド**のトラブルシューティングセクションを参照

---

この分離により、より安定したデプロイプロセスが実現されます。各ワークフローが単一の責任を持つことで、問題の特定と解決が容易になります。
