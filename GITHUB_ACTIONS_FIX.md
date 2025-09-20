# GitHub Actions ワークフロー修正ガイド

## 問題

CDK destroyは成功しているのに、その後に不要なクリーンアップスクリプトが実行され、here-documentの構文エラーでワークフローが失敗している。

## エラーメッセージ
```
✅  ***-dev-DatabaseStack: destroyed

🔧 Force deleting remaining resources...
/home/runner/work/_temp/xxx.sh: line 147: warning: here-document at line 100 delimited by end-of-file (wanted `EMPTY_TEMPLATE')
/home/runner/work/_temp/xxx.sh: line 148: syntax error: unexpected end of file
Error: Process completed with exit code 2.
```

## 修正が必要な箇所

GitHub Actionsのワークフローファイル（通常 `.github/workflows/` フォルダ内）で以下の問題を修正する必要があります：

### 1. CDK destroy成功後の不要な処理を削除

CDK destroyが成功した場合は、追加のクリーンアップ処理をスキップするように条件分岐を追加：

```yaml
# 修正前（問題のあるパターン）
- name: Deploy Database Stack
  run: |
    cdk destroy --force --require-approval never
    # ここで成功したにも関わらず、以下の処理が実行される
    echo "🔧 Force deleting remaining resources..."
    # 不要なクリーンアップ処理...

# 修正後（推奨）
- name: Deploy Database Stack
  run: |
    if cdk destroy --force --require-approval never; then
      echo "✅ CDK destroy completed successfully"
    else
      echo "❌ CDK destroy failed, proceeding with manual cleanup"
      echo "🔧 Force deleting remaining resources..."
      # 必要な場合のみクリーンアップ処理を実行
    fi
```

### 2. Here-document構文エラーの修正

エラーメッセージから判断すると、空のCloudFormationテンプレートを作成する部分で構文エラーが発生している：

```bash
# 修正前（問題のあるパターン）
cat > /tmp/empty-template.json << EMPTY_TEMPLATE
{
    "AWSTemplateFormatVersion": "2010-09-09",
    "Description": "Empty template for force deletion",
    "Resources": {}
# EMPTY_TEMPLATE の終了デリミタが欠けている

# 修正後
cat > /tmp/empty-template.json << 'EMPTY_TEMPLATE'
{
    "AWSTemplateFormatVersion": "2010-09-09",
    "Description": "Empty template for force deletion",
    "Resources": {}
}
EMPTY_TEMPLATE
```

### 3. 完全な修正例

```yaml
- name: Destroy Database Stack
  run: |
    set -e
    
    echo "🗄️ Destroying Database Stack..."
    
    # CDK destroyを実行し、成功した場合はそこで終了
    if cdk destroy ${{ env.PROJECT_NAME }}-${{ matrix.environment }}-DatabaseStack \
        --force \
        --require-approval never; then
      echo "✅ Database Stack destroyed successfully"
      exit 0
    fi
    
    # CDK destroyが失敗した場合のみ手動クリーンアップを実行
    echo "❌ CDK destroy failed, proceeding with manual cleanup"
    echo "🔧 Force deleting remaining resources..."
    
    # RDS クラスターの削除
    if aws rds describe-db-clusters --db-cluster-identifier "${{ env.PROJECT_NAME }}-${{ matrix.environment }}-db-cluster" 2>/dev/null; then
      echo "Deleting RDS cluster..."
      aws rds modify-db-cluster \
        --db-cluster-identifier "${{ env.PROJECT_NAME }}-${{ matrix.environment }}-db-cluster" \
        --no-deletion-protection \
        --apply-immediately || true
      
      aws rds delete-db-cluster \
        --db-cluster-identifier "${{ env.PROJECT_NAME }}-${{ matrix.environment }}-db-cluster" \
        --skip-final-snapshot || true
    fi
    
    # Secrets Managerの削除
    SECRET_ARNS=$(aws secretsmanager list-secrets \
      --query "SecretList[?contains(Name, '${{ env.PROJECT_NAME }}-${{ matrix.environment }}-db-credentials')].ARN" \
      --output text 2>/dev/null || echo "")
    
    if [ -n "$SECRET_ARNS" ]; then
      for SECRET_ARN in $SECRET_ARNS; do
        echo "Deleting secret: $SECRET_ARN"
        aws secretsmanager delete-secret \
          --secret-id "$SECRET_ARN" \
          --force-delete-without-recovery || true
      done
    fi
    
    # CloudFormationスタックの強制削除
    STACK_NAME="${{ env.PROJECT_NAME }}-${{ matrix.environment }}-DatabaseStack"
    STACK_STATUS=$(aws cloudformation describe-stacks \
      --stack-name "$STACK_NAME" \
      --query 'Stacks[0].StackStatus' \
      --output text 2>/dev/null || echo "NOT_FOUND")
    
    if [ "$STACK_STATUS" = "DELETE_FAILED" ]; then
      echo "Updating stack with empty template for force deletion..."
      
      # 正しいhere-document構文
      cat > /tmp/empty-template.json << 'EMPTY_TEMPLATE'
{
    "AWSTemplateFormatVersion": "2010-09-09",
    "Description": "Empty template for force deletion",
    "Resources": {}
}
EMPTY_TEMPLATE
      
      aws cloudformation update-stack \
        --stack-name "$STACK_NAME" \
        --template-body file:///tmp/empty-template.json || true
      
      sleep 10
      
      aws cloudformation delete-stack --stack-name "$STACK_NAME" || true
      
      rm -f /tmp/empty-template.json
    fi
    
    echo "✅ Manual cleanup completed"
```

## 推奨事項

1. **条件分岐の追加**: CDK destroyが成功した場合は追加処理をスキップ
2. **構文エラーの修正**: here-documentの終了デリミタを正しく記述
3. **エラーハンドリングの改善**: `|| true` を使用して、一部の処理が失敗しても継続
4. **ログの改善**: 各ステップの状況を明確に表示

## 確認方法

修正後のワークフローで以下を確認：

1. CDK destroyが成功した場合、余計なクリーンアップ処理が実行されないこと
2. CDK destroyが失敗した場合のみ、手動クリーンアップが実行されること
3. here-document構文エラーが発生しないこと
4. ワークフローが正常に完了すること
