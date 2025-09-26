# Database Stack Cleanup Guide

## Problem Description

When trying to delete the Database Stack, you may encounter the following error:

```
Secrets Manager can't find the specified secret. 
(Service: AWSSecretsManager; Status Code: 400; Error Code: ResourceNotFoundException)
```

This happens because:
1. The RDS cluster expects a specific secret that was auto-generated during creation
2. The secret may have been manually deleted or corrupted
3. There's a timing issue during the deletion process

## Quick Fix - Manual Cleanup

### Option 1: Use the Cleanup Script (Recommended)

```bash
cd iac
./cleanup-database-stack.sh dev YOUR_PROJECT_NAME
```

### Option 2: Manual AWS Console Steps

1. **Delete RDS Cluster First**:
   - Go to RDS Console → Clusters
   - Find your cluster: `{PROJECT_NAME}-{ENV}-db-cluster`
   - Disable deletion protection if enabled
   - Delete cluster (skip final snapshot for dev)

2. **Delete Associated Secrets**:
   - Go to Secrets Manager Console
   - Find secrets with pattern: `{PROJECT_NAME}-{ENV}-db-credentials`
   - Delete all matching secrets (force delete)

3. **Delete CloudFormation Stack**:
   - Go to CloudFormation Console
   - Find stack: `{PROJECT_NAME}-{ENV}-DatabaseStack`
   - Delete stack (should work now)

### Option 3: Force Delete via CLI

```bash
# Set your variables
export PROJECT_NAME="your-project-name"
export ENVIRONMENT="dev"
export STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-DatabaseStack"
export CLUSTER_NAME="${PROJECT_NAME}-${ENVIRONMENT}-db-cluster"

# 1. Delete RDS cluster
aws rds modify-db-cluster --db-cluster-identifier $CLUSTER_NAME --no-deletion-protection --apply-immediately
aws rds delete-db-cluster --db-cluster-identifier $CLUSTER_NAME --skip-final-snapshot

# 2. Wait for cluster deletion
aws rds wait db-cluster-deleted --db-cluster-identifier $CLUSTER_NAME

# 3. Delete secrets
aws secretsmanager list-secrets --query "SecretList[?contains(Name, '${PROJECT_NAME}-${ENVIRONMENT}-db-credentials')].ARN" --output text | xargs -I {} aws secretsmanager delete-secret --secret-id {} --force-delete-without-recovery

# 4. Delete CloudFormation stack
aws cloudformation delete-stack --stack-name $STACK_NAME
```

## Prevention Strategies

### 1. Improved Database Stack Configuration

The current database stack uses CDK's automatic secret generation, which can sometimes cause deletion issues. Consider these improvements:

- Add proper deletion policies
- Use more explicit secret naming
- Add better error handling

### 2. Deployment Best Practices

- **Always use the deployment scripts** instead of direct CDK commands
- **Check stack status** before attempting deletion
- **Use staging environment** to test changes before production
- **Enable deletion protection** for production databases

### 3. Monitoring and Alerts

Set up CloudWatch alarms for:
- RDS cluster status
- Secrets Manager access patterns
- CloudFormation stack events

## Common Issues and Solutions

### Issue: "Stack is in DELETE_FAILED state"

**Solution**: Use the cleanup script or manually delete resources as described above.

### Issue: "Cannot delete cluster due to deletion protection"

**Solution**: 
```bash
aws rds modify-db-cluster --db-cluster-identifier CLUSTER_NAME --no-deletion-protection --apply-immediately
```

### Issue: "Secret not found during deletion"

**Solution**: The secret was likely deleted manually. Skip to deleting the RDS cluster directly.

### Issue: Cleanup script fails with permission errors

**Solution**: Check your AWS credentials and IAM permissions. Ensure you have:
- `rds:*` permissions for cluster management
- `secretsmanager:*` permissions for secret management
- `cloudformation:*` permissions for stack management

## GitHub Actions Specific Issues

If you're seeing this in GitHub Actions, the issue is likely in the automated cleanup script. Check:

1. **Here-document syntax**: Ensure all heredoc delimiters are properly closed
2. **Environment variables**: Verify all required variables are set
3. **AWS credentials**: Ensure the GitHub Actions role has sufficient permissions

Example fix for heredoc syntax error:
```bash
# Wrong - missing closing delimiter
cat > template.json << EOF
{
  "Resources": {}
# Missing EOF here

# Correct - properly closed
cat > template.json << 'EOF'
{
  "Resources": {}
}
EOF
```

## Support

If you continue to have issues:

1. Check the AWS CloudFormation console for detailed error messages
2. Review AWS CloudTrail logs for the deletion attempts
3. Contact AWS Support if the issue persists
4. Consider recreating the database stack with a new name if cleanup fails completely

## Emergency Recovery

If all cleanup attempts fail and you need to start fresh:

1. Create database stack with a new PROJECT_NAME
2. Export data from the old database (if accessible)
3. Import data to the new database
4. Update application configurations
5. Continue with the orphaned resources cleanup later
