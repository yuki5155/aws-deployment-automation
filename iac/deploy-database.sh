#!/bin/bash

# Database Stack デプロイスクリプト
# 使用例: ./deploy-database.sh dev 0.5 2 60

set -e  # エラー時に停止

# 引数チェック
ENVIRONMENT=${1:-dev}
MIN_CAPACITY=${2:-0.5}
MAX_CAPACITY=${3:-2}
AUTO_PAUSE_MINUTES=${4:-60}

echo "======================================="
echo "Database Stack デプロイ"
echo "======================================="
echo "Environment: $ENVIRONMENT"
echo "Min Capacity: $MIN_CAPACITY ACU"
echo "Max Capacity: $MAX_CAPACITY ACU" 
echo "Auto Pause: $AUTO_PAUSE_MINUTES minutes"
echo "Project Name: ${PROJECT_NAME:-'not set'}"
echo "======================================="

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

# ビルド
echo "📦 Installing dependencies and building..."
npm install
npm run build

# CDKデプロイ
echo "🚀 Deploying Database Stack..."
cdk deploy --app "npx ts-node bin/database.ts" \
    --context environment="$ENVIRONMENT" \
    --context minCapacity="$MIN_CAPACITY" \
    --context maxCapacity="$MAX_CAPACITY" \
    --context autoPauseMinutes="$AUTO_PAUSE_MINUTES" \
    --require-approval never

echo "✅ Database Stack deployed successfully!"
echo ""
echo "📋 Next steps:"
echo "   1. Deploy Backend Stack: ./deploy-backend.sh $ENVIRONMENT"
echo "   2. Check stack outputs: aws cloudformation describe-stacks --stack-name $PROJECT_NAME-$ENVIRONMENT-DatabaseStack"
echo "   3. View secrets: aws secretsmanager get-secret-value --secret-id $PROJECT_NAME-$ENVIRONMENT-db-credentials"
