/**
 * ドメイン関連のユーティリティ関数
 */

/**
 * フロントエンドドメインからバックエンドドメインを推測
 * @param frontendDomain フロントエンドドメイン
 * @param environment 環境名
 * @returns バックエンドドメイン
 */
export function extractBackendDomainFromFrontend(frontendDomain: string, environment: string): string {
  const domainParts = frontendDomain.split('.');
  const rootDomain = domainParts.slice(-2).join('.');
  
  return getBackendDomain(rootDomain, environment);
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
      console.warn(`Unknown environment: ${environment}. Using api.${rootDomain}`);
      return `api.${rootDomain}`;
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
      console.warn(`Unknown environment: ${environment}. Using ${rootDomain}`);
      return rootDomain;
  }
}

/**
 * ルートドメインを抽出
 * @param domain 任意のドメイン
 * @returns ルートドメイン（最後の2つの部分）
 */
export function extractRootDomain(domain: string): string {
  const domainParts = domain.split('.');
  return domainParts.slice(-2).join('.');
}
