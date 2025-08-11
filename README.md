# automation-deploy-template

FastAPIバックエンドのAWSへの自動デプロイテンプレートプロジェクトです。GitHub ActionsとAWS CDKを使用して、ECS Fargateでのコンテナ化されたアプリケーションの完全自動化デプロイを実現します。

## 🏗️ アーキテクチャ

- **バックエンド**: FastAPI + Uvicorn
- **コンテナ**: Docker (Multi-stage build)
- **インフラ**: AWS ECS Fargate + Application Load Balancer
- **ネットワーク**: VPC + サブネット + NAT Gateway
- **CI/CD**: GitHub Actions
- **IaC**: AWS CDK (TypeScript)
- **SSL/TLS**: AWS Certificate Manager + Route53

## 📋 技術スタック

### バックエンド
- Python 3.13
- FastAPI
- Uvicorn
- Docker

### インフラストラクチャ
- AWS ECS Fargate
- AWS Application Load Balancer
- AWS ECR (Container Registry)
- AWS VPC
- AWS Certificate Manager
- AWS Route53
- AWS CloudWatch

### CI/CD
- GitHub Actions
- AWS CDK v2
- TypeScript

## 🚀 セットアップ

### 1. 前提条件

- AWS アカウント
- ドメイン名（Route53で管理）
- GitHub リポジトリ

### 2. AWSの初期設定

#### GitHub Actions用のOIDCプロバイダーとIAMロールを作成

**🎯 推奨方法: CloudFormationテンプレートを使用**

##### AWS Management Consoleを使用する場合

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

##### AWS CLIを使用する場合

```bash
# リポジトリをクローンしてディレクトリに移動
git clone <your-repo-url>
cd automation-deploy-template

# CloudFormationスタックをデプロイ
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

##### CloudFormationの出力を確認

デプロイ完了後、以下のコマンドで出力を確認：

```bash
# スタックの出力を確認
aws cloudformation describe-stacks \
  --stack-name github-actions-automation-deploy \
  --query 'Stacks[0].Outputs'
```

重要な出力値：
- **RoleArn**: GitHub SecretsのAWS_ROLE_TO_ASSUMEに設定
- **ConfigurationInstructions**: 設定手順の詳細

#### 補足: AWS_ROLE_TO_ASSUME の取得元

- `AWS_ROLE_TO_ASSUME` には、CloudFormationの出力 `RoleArn` の値（IAMロールARN）を設定してください。
- 参考として、テンプレートの `Outputs` 抜粋は次のとおりです。

```yaml
Outputs:
  RoleArn:
    Description: 'GitHub Actions用IAMロールのARN'
    Value: !GetAtt GitHubActionsRole.Arn
```

> 📝 CloudFormationテンプレートの詳細については、[iac/cloudformation/README.md](iac/cloudformation/README.md) を参照してください。

### 3. GitHub Secrets設定

CloudFormationの出力を使用して、リポジトリの `Settings > Secrets and variables > Actions` で以下のSecrets を設定してください：

#### 必須のSecrets

| Secret名 | 説明 | CloudFormation出力から取得 |
|---------|------|---------------------------|
| `AWS_REGION` | デプロイ先のAWSリージョン | デプロイしたリージョン（例: `ap-northeast-1`） |
| `AWS_ROLE_TO_ASSUME` | GitHub Actions用のIAMロールARN | **RoleArn** の値 |
| `BACKEND_DOMAIN_NAME` | バックエンドAPIのドメイン名 | 手動設定（例: `api.yourdomain.com`） |

#### GitHub Environments設定

リポジトリの `Settings > Environments` で以下の環境を作成してください：

- **staging**: ステージング環境用
- **production**: 本番環境用（保護ルール設定推奨）

### 4. ローカル開発環境セットアップ

```bash
# リポジトリをクローン（まだの場合）
git clone <your-repo-url>
cd automation-deploy-template

# バックエンド開発環境セットアップ
cd backend
pip install -r requirements.txt

# 開発サーバー起動
cd app
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Docker環境での実行
cd ../
docker compose up -d
```

### 5. IaC（Infrastructure as Code）セットアップ

```bash
# IaCディレクトリに移動
cd iac

# 依存関係をインストール
npm install

# TypeScriptファイルをビルド
npm run build
```

## 🎯 デプロイ手順

### 1. ネットワークインフラのデプロイ

GitHub ActionsのWorkflow Dispatchから実行：

1. `Actions` タブを選択
2. `Deploy Network Stack` を選択
3. `Run workflow` をクリック
4. パラメータを設定：
   - **environment**: `dev`, `stg`, `prod`
   - **cost_level**: `minimal`, `standard`, `high-availability`
   - **action**: `deploy`

### 2. バックエンドアプリケーションのデプロイ

GitHub ActionsのWorkflow Dispatchから実行：

1. `Actions` タブを選択
2. `Deploy Backend Stack` を選択
3. `Run workflow` をクリック
4. パラメータを設定：
   - **environment**: `dev`, `stg`, `prod`
   - **action**: `deploy`
   - **container_port**: `8000`
   - **cpu**: `256` または `512`
   - **memory**: `512` または `1024`

### 3. 自動デプロイ

`main` ブランチへのプッシュで自動的にバックエンドアプリケーションがデプロイされます。

## 💰 コストレベル

### minimal
- **構成**: パブリックサブネットのみ
- **NAT Gateway**: なし
- **月額コスト**: 最小（約$10-30）
- **用途**: 開発・テスト環境

### standard
- **構成**: パブリック + プライベートサブネット
- **NAT Gateway**: 1個
- **月額コスト**: 標準（約$50-100）
- **用途**: ステージング環境

### high-availability
- **構成**: パブリック + プライベートサブネット（冗長化）
- **NAT Gateway**: 2個（各AZ）
- **月額コスト**: 高（約$100-200）
- **用途**: 本番環境

## 🛠️ 開発

### ローカル開発

```bash
# バックエンド開発
cd backend/app
uvicorn main:app --reload

# Dockerでの開発
cd backend
docker compose up -d

# ログ確認
docker compose logs -f api
```

### コードの変更

1. `backend/app/main.py` でAPIを開発
2. `backend/requirements.txt` で依存関係を管理
3. `backend/dockers/Dockerfile.prod` でコンテナ設定を調整

### インフラの変更

1. `iac/lib/network-stack.ts` でネットワーク設定
2. `iac/lib/backend-stack.ts` でバックエンドインフラ設定
3. 変更後は `cd iac && npm run build` でビルド

## 🔧 トラブルシューティング

### AWS初期設定エラー

```bash
# CloudFormationスタック状態確認
aws cloudformation describe-stacks \
  --stack-name github-actions-automation-deploy

# エラー詳細確認
aws cloudformation describe-stack-events \
  --stack-name github-actions-automation-deploy
```

### デプロイエラー

```bash
# CDKスタックの状態確認
cd iac
npx cdk list
npx cdk diff dev-NetworkStack

# スタック削除（注意: データが失われます）
npx cdk destroy dev-BackendStack
npx cdk destroy dev-NetworkStack
```

### ECSサービスの確認

```bash
# ECSクラスター確認
aws ecs describe-clusters --clusters dev-BackendCluster

# サービス確認
aws ecs describe-services --cluster dev-BackendCluster --services dev-BackendService

# タスク確認
aws ecs list-tasks --cluster dev-BackendCluster
```

### ログ確認

```bash
# CloudWatch Logs
aws logs describe-log-groups --log-group-name-prefix "/ecs/dev-fastapi-backend"

# 最新のログ取得
aws logs tail /ecs/dev-fastapi-backend --follow
```

## 📚 参考リンク

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [AWS ECS Documentation](https://docs.aws.amazon.com/ecs/)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [CloudFormation Templates説明](iac/cloudformation/README.md)

## 📄 ライセンス

MIT License

## 🤝 貢献

プルリクエストやIssueは歓迎します！