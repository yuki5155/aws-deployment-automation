#!/bin/bash

# Database Stack 強制削除スクリプト
# CDK destroyが失敗した場合のマニュアルクリーンアップ用

set -e

# 引数チェック
ENVIRONMENT=${1:-dev}
PROJECT_NAME=${2:-$PROJECT_NAME}

if [ -z "$PROJECT_NAME" ]; then
    echo "❌ ERROR: PROJECT_NAME is required"
    echo "Usage: $0 <environment> <project_name>"
    echo "Example: $0 dev myapp"
    exit 1
fi

STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-DatabaseStack"
CLUSTER_NAME="${PROJECT_NAME}-${ENVIRONMENT}-db-cluster"
SECRET_NAME_PATTERN="${PROJECT_NAME}-${ENVIRONMENT}-db-credentials"

echo "======================================="
echo "Database Stack 強制削除"
echo "======================================="
echo "Environment: $ENVIRONMENT"
echo "Project Name: $PROJECT_NAME"
echo "Stack Name: $STACK_NAME"
echo "Cluster Name: $CLUSTER_NAME"
echo "======================================="

# AWS CLIの確認
if ! command -v aws &> /dev/null; then
    echo "❌ ERROR: AWS CLI is required"
    exit 1
fi

# 1. CloudFormationスタックの現在の状態を確認
echo "📋 Checking CloudFormation stack status..."
STACK_STATUS=$(aws cloudformation describe-stacks --stack-name "$STACK_NAME" --query 'Stacks[0].StackStatus' --output text 2>/dev/null || echo "NOT_FOUND")
echo "Current stack status: $STACK_STATUS"

if [ "$STACK_STATUS" = "NOT_FOUND" ]; then
    echo "✅ Stack not found - cleanup may already be complete"
    exit 0
fi

# 2. RDSクラスターの削除（削除保護解除 → 削除）
echo "🗄️ Attempting to delete RDS cluster..."
if aws rds describe-db-clusters --db-cluster-identifier "$CLUSTER_NAME" &>/dev/null; then
    echo "   Disabling deletion protection..."
    aws rds modify-db-cluster \
        --db-cluster-identifier "$CLUSTER_NAME" \
        --no-deletion-protection \
        --apply-immediately || echo "   Failed to disable deletion protection (may already be disabled)"
    
    echo "   Deleting RDS cluster..."
    aws rds delete-db-cluster \
        --db-cluster-identifier "$CLUSTER_NAME" \
        --skip-final-snapshot || echo "   Failed to delete cluster (may already be deleted)"
    
    echo "   Waiting for cluster deletion..."
    aws rds wait db-cluster-deleted --db-cluster-identifier "$CLUSTER_NAME" || echo "   Wait timeout or cluster already deleted"
else
    echo "   RDS cluster not found or already deleted"
fi

# 3. Secrets Managerシークレットの削除
echo "🔐 Deleting secrets..."
SECRET_ARNS=$(aws secretsmanager list-secrets --query "SecretList[?contains(Name, '${SECRET_NAME_PATTERN}')].ARN" --output text 2>/dev/null || echo "")
if [ -n "$SECRET_ARNS" ]; then
    for SECRET_ARN in $SECRET_ARNS; do
        echo "   Deleting secret: $SECRET_ARN"
        aws secretsmanager delete-secret \
            --secret-id "$SECRET_ARN" \
            --force-delete-without-recovery || echo "   Failed to delete secret (may already be deleted)"
    done
else
    echo "   No secrets found matching pattern: $SECRET_NAME_PATTERN"
fi

# 4. CloudFormationスタックの強制削除
echo "☁️ Attempting to delete CloudFormation stack..."
if [ "$STACK_STATUS" != "DELETE_COMPLETE" ] && [ "$STACK_STATUS" != "NOT_FOUND" ]; then
    # まず通常の削除を試行
    aws cloudformation delete-stack --stack-name "$STACK_NAME" || echo "   Normal delete failed, trying force delete..."
    
    # 数秒待機
    sleep 10
    
    # スタックの状態を再確認
    CURRENT_STATUS=$(aws cloudformation describe-stacks --stack-name "$STACK_NAME" --query 'Stacks[0].StackStatus' --output text 2>/dev/null || echo "NOT_FOUND")
    
    if [ "$CURRENT_STATUS" = "DELETE_FAILED" ]; then
        echo "   Normal delete failed, attempting force delete with empty template..."
        
        # 空のテンプレートを作成
        cat > /tmp/empty-template.json << 'EOF'
{
    "AWSTemplateFormatVersion": "2010-09-09",
    "Description": "Empty template for force deletion",
    "Resources": {}
}
EOF
        
        # 空のテンプレートでスタックを更新（リソースを強制削除）
        aws cloudformation update-stack \
            --stack-name "$STACK_NAME" \
            --template-body file:///tmp/empty-template.json || echo "   Update with empty template failed"
        
        # 再度削除を試行
        sleep 10
        aws cloudformation delete-stack --stack-name "$STACK_NAME" || echo "   Final delete attempt failed"
        
        # 一時ファイルを削除
        rm -f /tmp/empty-template.json
    fi
    
    echo "   Waiting for stack deletion..."
    aws cloudformation wait stack-delete-complete --stack-name "$STACK_NAME" || echo "   Wait timeout - check AWS console for final status"
else
    echo "   Stack already deleted or in final state: $STACK_STATUS"
fi

echo ""
echo "✅ Cleanup process completed!"
echo ""
echo "📋 Next steps:"
echo "   1. Verify in AWS Console that all resources are deleted"
echo "   2. Check for any remaining orphaned resources"
echo "   3. If issues persist, contact AWS Support"
echo ""
echo "💡 To prevent this issue in the future:"
echo "   - Use 'cdk destroy' only when stack is in a stable state"
echo "   - Avoid manual deletion of RDS-managed secrets"
echo "   - Consider using deletion protection for production databases"
