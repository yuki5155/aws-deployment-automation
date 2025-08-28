/**
 * 環境変数関連のユーティリティ関数
 */

/**
 * プロジェクト名を環境変数から取得
 * @returns プロジェクト名
 * @throws PROJECT_NAME環境変数が設定されていない場合
 */
export function getProjectName(): string {
  const projectName = process.env.PROJECT_NAME;
  if (!projectName) {
    throw new Error('PROJECT_NAME environment variable is required');
  }
  return projectName;
}

/**
 * 環境名を環境変数から取得（contextとフォールバック対応）
 * @param app CDKアプリケーションインスタンス
 * @param defaultEnv デフォルト環境名
 * @returns 環境名
 */
export function getEnvironment(app?: any, defaultEnv: string = 'dev'): string {
  if (app) {
    return app.node.tryGetContext('environment') || process.env.ENVIRONMENT || defaultEnv;
  }
  return process.env.ENVIRONMENT || defaultEnv;
}

/**
 * コストレベルを環境変数から取得（contextとフォールバック対応）
 * @param app CDKアプリケーションインスタンス
 * @returns コストレベル
 */
export function getCostLevel(app?: any): string {
  if (app) {
    return app.node.tryGetContext('costLevel') || process.env.COST_LEVEL || 'standard';
  }
  return process.env.COST_LEVEL || 'standard';
}

/**
 * ルートドメインを環境変数から取得（contextとフォールバック対応）
 * @param app CDKアプリケーションインスタンス
 * @param envVarName 環境変数名
 * @returns ルートドメイン名（未設定の場合はundefined）
 */
export function getRootDomain(app?: any, envVarName: string = 'ROOT_DOMAIN'): string | undefined {
  if (app) {
    return app.node.tryGetContext('rootDomain') || process.env[envVarName];
  }
  return process.env[envVarName];
}

/**
 * 環境に応じたバックエンドドメインを構築
 * @param rootDomain ルートドメイン
 * @param environment 環境（dev, stg, prod）
 * @returns バックエンドドメイン
 */
export function getBackendDomain(rootDomain: string, environment: string): string {
  switch (environment) {
    case 'dev':
      return `devapi.${rootDomain}`;
    case 'stg':
      return `stgapi.${rootDomain}`;
    case 'prod':
      return `api.${rootDomain}`;
    default:
      throw new Error(`Unsupported environment: ${environment}. Supported environments are: dev, stg, prod`);
  }
}

/**
 * 環境に応じたフロントエンドドメインを構築
 * @param rootDomain ルートドメイン
 * @param environment 環境（dev, stg, prod）
 * @returns フロントエンドドメイン
 */
export function getFrontendDomain(rootDomain: string, environment: string): string {
  switch (environment) {
    case 'dev':
      return `dev.${rootDomain}`;
    case 'stg':
      return `stg.${rootDomain}`;
    case 'prod':
      return rootDomain;
    default:
      throw new Error(`Unsupported environment: ${environment}. Supported environments are: dev, stg, prod`);
  }
}

/**
 * ドメイン名を環境変数から取得（contextとフォールバック対応）
 * @deprecated 新しい実装では getRootDomain, getBackendDomain, getFrontendDomain を使用してください
 * @param app CDKアプリケーションインスタンス
 * @param envVarName 環境変数名
 * @returns ドメイン名（未設定の場合はundefined）
 */
export function getDomainName(app?: any, envVarName: string = 'DOMAIN_NAME'): string | undefined {
  if (app) {
    return app.node.tryGetContext('domainName') || process.env[envVarName];
  }
  return process.env[envVarName];
}

/**
 * コンテナポートを環境変数から取得（contextとフォールバック対応）
 * @param app CDKアプリケーションインスタンス
 * @param defaultPort デフォルトポート
 * @returns ポート番号
 */
export function getContainerPort(app?: any, defaultPort: number = 8000): number {
  if (app) {
    const contextPort = app.node.tryGetContext('containerPort');
    if (contextPort !== undefined) {
      return typeof contextPort === 'number' ? contextPort : parseInt(contextPort.toString());
    }
  }
  return process.env.CONTAINER_PORT ? parseInt(process.env.CONTAINER_PORT) : defaultPort;
}

/**
 * イメージタグを環境変数から取得
 * @returns イメージタグ（デフォルト: 'latest'）
 */
export function getImageTag(): string {
  return process.env.IMAGE_TAG || 'latest';
}

/**
 * CPU設定を環境変数から取得
 * @returns CPU値（デフォルト: 256）
 */
export function getCpu(): number {
  return process.env.CPU ? parseInt(process.env.CPU) : 256;
}

/**
 * メモリ設定を環境変数から取得
 * @returns メモリ値（デフォルト: 512）
 */
export function getMemory(): number {
  return process.env.MEMORY ? parseInt(process.env.MEMORY) : 512;
}

/**
 * 希望インスタンス数を環境変数から取得
 * @returns 希望インスタンス数（デフォルト: 1）
 */
export function getDesiredCount(): number {
  return process.env.DESIRED_COUNT ? parseInt(process.env.DESIRED_COUNT) : 1;
}

/**
 * CDKデフォルトアカウントを環境変数から取得
 * @returns AWSアカウントID
 */
export function getCdkDefaultAccount(): string | undefined {
  return process.env.CDK_DEFAULT_ACCOUNT;
}

/**
 * CDKデフォルトリージョンを環境変数から取得
 * @param defaultRegion デフォルトリージョン
 * @returns AWSリージョン
 */
export function getCdkDefaultRegion(defaultRegion: string = 'ap-northeast-1'): string {
  return process.env.CDK_DEFAULT_REGION || defaultRegion;
}

/**
 * 有効なコストレベルのリスト
 */
export const VALID_COST_LEVELS = ['minimal', 'standard', 'high-availability'] as const;

/**
 * コストレベルの型定義
 */
export type CostLevel = typeof VALID_COST_LEVELS[number];

/**
 * コストレベルのバリデーション
 * @param costLevel 検証するコストレベル
 * @throws 無効なコストレベルの場合
 */
export function validateCostLevel(costLevel: string): void {
  if (!VALID_COST_LEVELS.includes(costLevel as CostLevel)) {
    throw new Error(`Invalid costLevel: ${costLevel}. Valid options are: ${VALID_COST_LEVELS.join(', ')}`);
  }
}
