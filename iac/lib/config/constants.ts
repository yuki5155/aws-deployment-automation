/**
 * アプリケーション全体で使用される定数定義
 * 
 * 使用例:
 * - Frontend S3 Bucket: createS3BucketName('myapp', 'prod', 'frontend', '123456789012', 'ap-northeast-1')
 *   → 'myapp-prod-frontend-123456789012-ap-northeast-1'
 * 
 * - Backend S3 Bucket: createS3BucketName('myapp', 'prod', 'backend', '123456789012', 'ap-northeast-1', 'data') 
 *   → 'myapp-prod-backend-123456789012-ap-northeast-1-data'
 * 
 * - Frontend ECR: createEcrRepositoryName('myapp', 'prod', 'frontend')
 *   → 'myapp-prod-frontend'
 * 
 * - Worker ECR: createEcrRepositoryName('myapp', 'prod', 'worker')
 *   → 'myapp-prod-worker'
 */

/**
 * スタックタイプの定数
 */
export const STACK_TYPES = {
  NETWORK: 'Network',
  DATABASE: 'Database',
  BACKEND: 'Backend',
  FRONTEND: 'Frontend',
  SECRETS: 'Secrets',
} as const;

export type StackType = typeof STACK_TYPES[keyof typeof STACK_TYPES];

/**
 * リソースタイプの定数
 */
export const RESOURCE_TYPES = {
  // Storage
  S3_BUCKET: 'bucket',
  
  // Container Services  
  ECR_REPOSITORY: 'repository',
  ECS_CLUSTER: 'cluster',
  ECS_SERVICE: 'service',
  ECS_TASK_DEFINITION: 'task-definition',
  
  // Load Balancer
  ALB: 'alb',
  TARGET_GROUP: 'target-group',
  
  // Networking
  VPC: 'vpc',
  SUBNET: 'subnet',
  
  // Monitoring
  LOG_GROUP: 'log-group',
  
  // Content Delivery
  CLOUDFRONT_DISTRIBUTION: 'distribution',
  
  // DNS
  HOSTED_ZONE: 'hosted-zone',
  
  // Security
  CERTIFICATE: 'certificate',
} as const;

export type ResourceType = typeof RESOURCE_TYPES[keyof typeof RESOURCE_TYPES];

/**
 * スタック名生成関数
 */
export const createStackName = (projectName: string, environment: string, stackType: StackType): string => {
  return `${projectName}-${environment}-${stackType}Stack`;
};

/**
 * 汎用リソース命名関数
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param resourceType リソースタイプ
 * @param suffix 追加サフィックス（オプション）
 */
export const createResourceName = (
  projectName: string, 
  environment: string, 
  resourceType: string, 
  suffix?: string
): string => {
  const baseName = `${projectName}-${environment}-${resourceType}`;
  return suffix ? `${baseName}-${suffix}` : baseName;
};

/**
 * S3バケット命名関数（グローバル一意性を保証）
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param purpose バケットの用途 (frontend, backend, data, etc.)
 * @param accountId AWSアカウントID
 * @param region AWSリージョン
 * @param additionalSuffix 追加の一意サフィックス（オプション）
 */
export const createS3BucketName = (
  projectName: string, 
  environment: string, 
  purpose: string,
  accountId: string,
  region: string,
  additionalSuffix?: string
): string => {
  // S3バケット名の制約に合わせて小文字とハイフンのみ使用
  const baseName = `${projectName}-${environment}-${purpose}-${accountId}-${region}`;
  return additionalSuffix ? `${baseName}-${additionalSuffix}` : baseName;
};

/**
 * S3バケット命名関数（CDKスタック内での使用を想定）
 * @param stack CDKスタックインスタンス
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param purpose バケットの用途
 * @param additionalSuffix 追加サフィックス（オプション）
 * 
 * 使用例:
 * - Frontend: createS3BucketNameFromStack(this, 'myapp', 'prod', 'frontend')
 *   → 'myapp-prod-frontend-123456789012-ap-northeast-1'
 * 
 * - Backend Data: createS3BucketNameFromStack(this, 'myapp', 'prod', 'backend', 'uploads')
 *   → 'myapp-prod-backend-123456789012-ap-northeast-1-uploads'
 * 
 * - Logs: createS3BucketNameFromStack(this, 'myapp', 'prod', 'logs', 'access')
 *   → 'myapp-prod-logs-123456789012-ap-northeast-1-access'
 */
export const createS3BucketNameFromStack = (
  stack: { account?: string; region?: string },
  projectName: string, 
  environment: string, 
  purpose: string,
  additionalSuffix?: string
): string => {
  // CDKスタックから実際のアカウントIDとリージョンを取得
  const accountId = stack.account || 'unknown-account';
  const region = stack.region || 'unknown-region';
  
  // アカウントIDとリージョンでほぼ確実にユニークになるが、
  // 同じプロジェクト・環境・用途で複数バケットが必要な場合はadditionalSuffixを使用
  return createS3BucketName(projectName, environment, purpose, accountId, region, additionalSuffix);
};

/**
 * ECRリポジトリ命名関数
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param serviceName サービス名 (backend, frontend, worker, etc.)
 */
export const createEcrRepositoryName = (
  projectName: string, 
  environment: string, 
  serviceName: string = 'backend'
): string => {
  return `${projectName}-${environment}-${serviceName}`;
};

/**
 * ECSリソース命名関数
 */
export const createEcsClusterName = (projectName: string, environment: string, serviceName: string = 'backend'): string => {
  return createResourceName(projectName, environment, `${serviceName}-cluster`);
};

export const createEcsServiceName = (projectName: string, environment: string, serviceName: string = 'backend'): string => {
  return createResourceName(projectName, environment, `${serviceName}-service`);
};

export const createEcsTaskDefinitionName = (projectName: string, environment: string, serviceName: string = 'backend', taskName: string | null = null): string => {
  const baseName = createResourceName(projectName, environment, `${serviceName}-task-definition`);
  return taskName ? `${baseName}-${taskName}` : baseName;
};

/**
 * CloudWatchログループ命名関数
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param serviceName サービス名
 * @param logType ログタイプ (ecs, lambda, api-gateway, etc.)
 */
export const createLogGroupName = (
  projectName: string, 
  environment: string, 
  serviceName: string = 'backend',
  logType: string = 'ecs'
): string => {
  return `/${logType}/${projectName}-${environment}-${serviceName}`;
};

/**
 * CloudFrontコメント生成関数
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param purpose 用途 (frontend, api, cdn, etc.)
 * @param domainName カスタムドメイン名（オプション）
 */
export const createCloudFrontComment = (
  projectName: string, 
  environment: string, 
  purpose: string = 'frontend',
  domainName?: string
): string => {
  const baseComment = `${projectName} ${environment} ${purpose} Distribution`;
  if (domainName) {
    return `${baseComment} with custom domain: ${domainName}`;
  }
  return `${baseComment} (CloudFront default domain)`;
};

/**
 * タグのデフォルト設定
 */
export const createDefaultTags = (
  projectName: string, 
  environment: string, 
  stackType: StackType, 
  costLevel: string,
  additionalTags?: Record<string, string>
) => {
  const baseTags = {
    Project: projectName,
    Environment: environment,
    StackType: stackType,
    CostLevel: costLevel,
  };
  
  return additionalTags ? { ...baseTags, ...additionalTags } : baseTags;
};

/**
 * VPC検索タグ生成関数
 */
export const createVpcLookupTags = (projectName: string, environment: string) => {
  return {
    Project: projectName,
    Environment: environment,
    StackType: STACK_TYPES.NETWORK,
  };
};

/**
 * リソース検索用タグ生成関数
 * @param projectName プロジェクト名
 * @param environment 環境名
 * @param stackType スタックタイプ
 * @param additionalTags 追加タグ（オプション）
 */
export const createResourceLookupTags = (
  projectName: string, 
  environment: string, 
  stackType: StackType,
  additionalTags?: Record<string, string>
) => {
  const baseTags = {
    Project: projectName,
    Environment: environment,
    StackType: stackType,
  };
  
  return additionalTags ? { ...baseTags, ...additionalTags } : baseTags;
};
