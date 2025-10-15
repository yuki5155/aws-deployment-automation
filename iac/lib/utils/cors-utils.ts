/**
 * CORS関連のユーティリティ関数
 * クラウド環境でのCORS設定を管理
 */

/**
 * 環境に応じたCORSドメインを構築
 * @param environment 環境名 (dev, stg, prod)
 * @param rootDomain ルートドメイン (例: yourdomain.com)
 * @returns CORSで許可するドメインのカンマ区切り文字列
 */
export function buildCorsDomainsForEnvironment(environment: string, rootDomain?: string): string {
  const domains: string[] = [];
  
  if (rootDomain) {
    // フロントエンドドメインを環境に応じて追加
    switch (environment) {
      case 'dev':
        domains.push(`dev.${rootDomain}`);
        break;
      case 'stg':
        domains.push(`stg.${rootDomain}`);
        break;
      case 'prod':
        domains.push(rootDomain, `www.${rootDomain}`);
        break;
      default:
        console.warn(`Unknown environment: ${environment}. Using default domain configuration.`);
        domains.push(rootDomain);
    }
  }
  
  // 重複を除去してカンマ区切りで返す
  const uniqueDomains = Array.from(new Set(domains));
  console.log(`🌐 CORS domains for ${environment}: ${uniqueDomains.join(', ')}`);
  return uniqueDomains.join(',');
}

/**
 * 環境に応じたCORS設定を取得
 * IaC（クラウド環境）では常にis_local=falseになる
 * @param environment 環境名
 * @param rootDomain ルートドメイン
 * @returns CORS設定オブジェクト
 */
export function getCorsEnvironmentConfig(environment: string, rootDomain?: string) {
  // クラウド環境では常にlocal=falseになる（httpsを使用）
  const isLocal = false;
  
  // Cookie domain: ドット付きルートドメイン（サブドメイン間で共有するため）
  const cookieDomain = rootDomain ? `.${rootDomain}` : undefined;
  
  return {
    CORS_IS_LOCAL: 'false', // クラウド環境では常にfalse（httpsを使用）
    CORS_DOMAINS: buildCorsDomainsForEnvironment(environment, rootDomain),
    CORS_PORTS: undefined, // クラウド環境ではポート指定不要（443/80がデフォルト）
    CORS_ALLOW_CREDENTIALS: 'true',
    CORS_MAX_AGE: '600',
    COOKIE_DOMAIN: cookieDomain, // サブドメイン間でCookieを共有
  };
}
