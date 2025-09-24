#!/bin/bash

# Backend Stack 削除専用スクリプト
# 使用例: ./destroy-backend.sh dev

set -e  # エラー時に停止

# 引数チェック
ENVIRONMENT=${1:-dev}

echo "========================================="
echo "Backend Stack 削除"
echo "========================================="
echo "Environment: $ENVIRONMENT"
echo "Project Name: ${PROJECT_NAME:-'not set'}"
echo "========================================="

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

# スタック名を構築
STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-BackendStack"

echo "🔍 Checking if Backend Stack exists..."

# スタックの存在確認
if ! aws cloudformation describe-stacks --stack-name "$STACK_NAME" &>/dev/null; then
    echo "ℹ️ Backend Stack '$STACK_NAME' does not exist or was already deleted"
    exit 0
fi

echo "✅ Backend Stack found: $STACK_NAME"
echo ""

# 確認プロンプト
echo "⚠️ This will permanently delete the following resources:"
echo "   - ECS Service and Tasks"
echo "   - Application Load Balancer"
echo "   - Target Groups and Security Groups"
echo "   - ECR Repository and all images"
echo "   - CloudWatch Log Groups"
echo "   - IAM Roles and Policies"
echo "   - SSL Certificates (if any)"
echo "   - Route53 Records (if any)"
echo ""

read -p "Are you sure you want to destroy the ${ENVIRONMENT} backend infrastructure? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Destruction cancelled"
    exit 0
fi

echo ""
echo "🗄️ Destroying Backend Stack: $STACK_NAME"

# ビルド（CDK実行に必要）
echo "📦 Installing dependencies and building..."
npm install
npm run build

# CDK destroy実行
echo "🗑️ Running CDK destroy..."
if cdk destroy --app "npx ts-node bin/backend.ts" \
    --context environment="$ENVIRONMENT" \
    --force \
    --require-approval never; then
    
    echo ""
    echo "✅ Backend Stack destroyed successfully!"
    echo ""
    echo "📋 Cleanup completed:"
    echo "   - ECS Service: Terminated"
    echo "   - Load Balancer: Deleted"
    echo "   - ECR Repository: Deleted (all environments)"
    echo "   - Docker Images: Deleted"
    echo "   - CloudWatch Logs: Deleted"
    echo "   - IAM Roles: Deleted"
    echo "   - Security Groups: Deleted"
    echo "   - SSL Certificates: Deleted"
    echo ""
    echo "💡 Note:"
    echo "   - Network Stack (VPC): Preserved"
    echo "   - Database Stack: Preserved"
    echo "   - To delete those, use their respective destroy scripts"
    echo ""
    echo "🔄 To redeploy backend:"
    echo "   ./deploy-backend-with-migration.sh $ENVIRONMENT deploy"
    
else
    echo ""
    echo "❌ CDK destroy failed"
    echo ""
    echo "🛠️ Possible solutions:"
    echo "   1. Check AWS console for stuck resources"
    echo "   2. Manually delete problematic resources"
    echo "   3. Try running the command again"
    echo "   4. Contact AWS Support if issues persist"
    echo ""
    echo "📋 Common issues:"
    echo "   - Load Balancer deletion in progress (wait 5-10 minutes)"
    echo "   - ECS Service scaling down (wait for tasks to stop)"
    echo "   - ENIs attached to security groups (automatic cleanup)"
    
    exit 1
fi
