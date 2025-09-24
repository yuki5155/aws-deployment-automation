#!/bin/bash

# Backend Stack デプロイ・管理スクリプト（マイグレーション付き）
# 使用例: 
#   ./deploy-backend-with-migration.sh dev deploy
#   ./deploy-backend-with-migration.sh dev destroy

set -e  # エラー時に停止

# 引数チェック
ENVIRONMENT=${1:-dev}
ACTION=${2:-deploy}

echo "========================================="
echo "Backend Stack 管理（マイグレーション付き）"
echo "========================================="
echo "Environment: $ENVIRONMENT"
echo "Action: $ACTION"
echo "Project Name: ${PROJECT_NAME:-'not set'}"
echo "========================================="

# アクション検証
VALID_ACTIONS=("deploy" "destroy")
if [[ ! " ${VALID_ACTIONS[@]} " =~ " ${ACTION} " ]]; then
    echo "❌ ERROR: Invalid action: $ACTION"
    echo "Valid actions: ${VALID_ACTIONS[*]}"
    echo "Usage: $0 <environment> <action>"
    echo "Example: $0 dev deploy"
    echo "Example: $0 dev destroy"
    exit 1
fi

# PROJECT_NAME環境変数チェック
if [ -z "$PROJECT_NAME" ]; then
    echo "❌ ERROR: PROJECT_NAME environment variable is required"
    echo "   例: export PROJECT_NAME=myapp"
    exit 1
fi

# 依存関係確認
if ! command -v npm &> /dev/null; then
    echo "❌ ERROR: npm is required"
    exit 1
fi

if ! command -v cdk &> /dev/null; then
    echo "❌ ERROR: AWS CDK is required"
    echo "   インストール: npm install -g aws-cdk"
    exit 1
fi

if ! command -v aws &> /dev/null; then
    echo "❌ ERROR: AWS CLI is required"
    exit 1
fi

# アクション別実行
if [ "$ACTION" = "destroy" ]; then
    echo "🗑️ Destroying Backend Stack..."
    
    # 確認プロンプト
    read -p "Are you sure you want to destroy the ${ENVIRONMENT} backend infrastructure? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "❌ Destruction cancelled"
        exit 0
    fi
    
    # スタック名を構築
    STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-BackendStack"
    
    echo "🗄️ Destroying Backend Stack: $STACK_NAME"
    
    # ビルド（CDK実行に必要）
    echo "📦 Installing dependencies and building..."
    npm install
    npm run build
    
    # CDK destroy実行
    cdk destroy --app "npx ts-node bin/backend.ts" \
        --context environment="$ENVIRONMENT" \
        --force \
        --require-approval never
    
    echo "✅ Backend Stack destroyed successfully!"
    echo ""
    echo "📋 Cleanup completed:"
    echo "   - ECS Service: Terminated"
    echo "   - Load Balancer: Deleted"
    echo "   - ECR Repository: Deleted (all environments)"
    echo "   - Docker Images: Deleted"
    echo "   - CloudWatch Logs: Deleted"
    echo "   - IAM Roles: Deleted"
    echo ""
    echo "💡 Note:"
    echo "   - Network and Database stacks are preserved"
    echo "   - Delete those separately if needed"
    
    exit 0
fi

# Deploy処理（従来のコード）
echo "📦 Installing dependencies and building..."
npm install
npm run build

# CDKデプロイ（バックエンドスタック）
echo "🚀 Deploying Backend Stack..."
cdk deploy --app "npx ts-node bin/backend.ts" \
    --context environment="$ENVIRONMENT" \
    --require-approval never

# スタック情報を取得
STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-BackendStack"
echo "📋 Getting stack outputs..."

# クラスター名とマイグレーションタスク定義を取得
CLUSTER_NAME=$(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query 'Stacks[0].Outputs[?OutputKey==`ClusterName`].OutputValue' \
  --output text)

MIGRATION_TASK_DEF=$(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query 'Stacks[0].Outputs[?OutputKey==`MigrationTaskDefinition`].OutputValue' \
  --output text)

# データベースモードを確認
DATABASE_MODE=$(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseMode`].OutputValue' \
  --output text)

echo "📊 Configuration detected:"
echo "   Database Mode: $DATABASE_MODE"

# VPCとサブネット情報を取得（NetworkStackから）
NETWORK_STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-NetworkStack"
VPC_ID=$(aws cloudformation describe-stacks \
  --stack-name "$NETWORK_STACK_NAME" \
  --query 'Stacks[0].Outputs[?OutputKey==`VpcId`].OutputValue' \
  --output text 2>/dev/null || echo "")

if [ -z "$VPC_ID" ]; then
    echo "⚠️ WARNING: Could not get VPC info from NetworkStack"
    echo "   Using default VPC configuration for migration task"
    SUBNET_CONFIG=""
else
    # プライベートサブネットを取得
    PRIVATE_SUBNETS=$(aws cloudformation describe-stacks \
      --stack-name "$NETWORK_STACK_NAME" \
      --query 'Stacks[0].Outputs[?contains(OutputKey, `PrivateSubnet`)].OutputValue' \
      --output text | tr '\t' ',' 2>/dev/null || echo "")
    
    if [ -n "$PRIVATE_SUBNETS" ]; then
        SUBNET_CONFIG="--network-configuration awsvpcConfiguration={subnets=[${PRIVATE_SUBNETS}],assignPublicIp=DISABLED}"
    else
        echo "⚠️ WARNING: Could not get subnet info, using default configuration"
        SUBNET_CONFIG=""
    fi
fi

echo "========================================="

if [ "$DATABASE_MODE" = "ENABLED" ]; then
    echo "🔄 Running database migrations..."
    echo "   Cluster: $CLUSTER_NAME"
    echo "   Migration Task: $(basename $MIGRATION_TASK_DEF)"
    echo "   Mode: Database migrations"
else
    echo "⏭️ Running no-op migration task..."
    echo "   Cluster: $CLUSTER_NAME"  
    echo "   Migration Task: $(basename $MIGRATION_TASK_DEF)"
    echo "   Mode: No database (skipping migrations)"
fi

echo "========================================="

# マイグレーションタスクを実行
MIGRATION_TASK_ARN=$(aws ecs run-task \
  --cluster "$CLUSTER_NAME" \
  --task-definition "$MIGRATION_TASK_DEF" \
  --launch-type FARGATE \
  $SUBNET_CONFIG \
  --query 'tasks[0].taskArn' \
  --output text)

if [ "$MIGRATION_TASK_ARN" = "None" ] || [ -z "$MIGRATION_TASK_ARN" ]; then
    echo "❌ Failed to start migration task"
    exit 1
fi

echo "📋 Migration task started: $(basename $MIGRATION_TASK_ARN)"

if [ "$DATABASE_MODE" = "ENABLED" ]; then
    echo "⏳ Waiting for database migrations to complete..."
else
    echo "⏳ Waiting for no-op task to complete..."
fi

# マイグレーションタスクの完了を待機
aws ecs wait tasks-stopped \
  --cluster "$CLUSTER_NAME" \
  --tasks "$MIGRATION_TASK_ARN"

# マイグレーション結果を確認
EXIT_CODE=$(aws ecs describe-tasks \
  --cluster "$CLUSTER_NAME" \
  --tasks "$MIGRATION_TASK_ARN" \
  --query 'tasks[0].containers[0].exitCode' \
  --output text)

if [ "$EXIT_CODE" = "0" ]; then
    if [ "$DATABASE_MODE" = "ENABLED" ]; then
        echo "✅ Database migrations completed successfully!"
    else
        echo "✅ No-database deployment completed successfully!"
    fi
else
    echo "❌ Migration task failed with exit code: $EXIT_CODE"
    echo "📋 Check CloudWatch logs for details:"
    echo "   Log Group: /ecs/${PROJECT_NAME}-${ENVIRONMENT}-backend"
    if [ "$DATABASE_MODE" = "ENABLED" ]; then
        echo "   Log Stream: migration/migration-runner/$(basename $MIGRATION_TASK_ARN)"
    else
        echo "   Log Stream: no-migration/no-migration-runner/$(basename $MIGRATION_TASK_ARN)"
    fi
    exit 1
fi

echo "========================================="
echo "🎉 Backend deployment completed successfully!"
echo ""
echo "📋 Resources created:"
echo "   - Backend Stack: $STACK_NAME"
echo "   - ECS Cluster: $CLUSTER_NAME" 
echo "   - Migration Task: $(basename $MIGRATION_TASK_DEF)"
echo "   - App Service: Deployed successfully"
echo ""
echo "🚀 Migration Benefits:"
echo "   ✅ Migrations run once per deployment (not per container)"
echo "   ✅ Database migrations separated from app startup"
echo "   ✅ No concurrent migration conflicts"
echo "   ✅ Clean separation of concerns"
echo ""
echo "📊 Next steps:"
echo "   1. Check service health: aws ecs describe-services --cluster $CLUSTER_NAME"
echo "   2. View logs: aws logs tail /ecs/${PROJECT_NAME}-${ENVIRONMENT}-backend --follow"
echo "   3. Monitor service: aws ecs describe-services --cluster $CLUSTER_NAME"
echo "   4. Run migrations again (if needed): aws ecs run-task --cluster $CLUSTER_NAME --task-definition $MIGRATION_TASK_DEF"
