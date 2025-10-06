/**
 * Default IAM policy configurations
 * All policies and resources should be defined here
 */

/**
 * Secrets Manager policy configuration
 */
export interface SecretsManagerPolicyConfig {
  actions: string[];
  resourcePatterns: (region: string, account: string, projectName: string, environment: string) => string[];
}

export const SECRETS_MANAGER_POLICY: SecretsManagerPolicyConfig = {
  actions: [
    'secretsmanager:GetSecretValue',
    'secretsmanager:DescribeSecret',
  ],
  resourcePatterns: (region: string, account: string, projectName: string, environment: string) => [
    // RDS auto-generated secrets (standard pattern)
    `arn:aws:secretsmanager:${region}:${account}:secret:rds-db-credentials/*`,
    // Project-specific secrets
    `arn:aws:secretsmanager:${region}:${account}:secret:${projectName}-${environment}-*`,
    // CDK-generated secrets (broader pattern)
    `arn:aws:secretsmanager:${region}:${account}:secret:${projectName}*`,
    // Actual secret ARN pattern
    `arn:aws:secretsmanager:${region}:${account}:secret:*DatabaseStack*`,
  ],
};

/**
 * RDS Data API policy configuration
 */
export interface RdsDataApiPolicyConfig {
  actions: string[];
}

export const RDS_DATA_API_POLICY: RdsDataApiPolicyConfig = {
  actions: [
    'rds-data:ExecuteStatement',
    'rds-data:BatchExecuteStatement',
    'rds-data:BeginTransaction',
    'rds-data:CommitTransaction',
    'rds-data:RollbackTransaction',
  ],
};

/**
 * Task role configuration
 */
export const TASK_ROLE_CONFIG = {
  assumedBy: 'ecs-tasks.amazonaws.com',
  description: 'Task role for backend ECS service',
  managedPolicies: [] as string[],
};

/**
 * Execution role configuration
 */
export const EXECUTION_ROLE_CONFIG = {
  assumedBy: 'ecs-tasks.amazonaws.com',
  description: 'Execution role for backend ECS tasks (for secrets and ECR access)',
  managedPolicies: ['service-role/AmazonECSTaskExecutionRolePolicy'],
};

/**
 * Execution role Secrets Manager policy configuration (broader access)
 */
export interface ExecutionRoleSecretsPolicyConfig {
  actions: string[];
  resourcePatterns: (region: string, account: string) => string[];
}

export const EXECUTION_ROLE_SECRETS_POLICY: ExecutionRoleSecretsPolicyConfig = {
  actions: [
    'secretsmanager:GetSecretValue',
    'secretsmanager:DescribeSecret',
  ],
  resourcePatterns: (region: string, account: string) => [
    // All secrets access (required at task execution time)
    `arn:aws:secretsmanager:${region}:${account}:secret:*`,
  ],
};

