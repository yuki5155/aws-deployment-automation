/**
 * フロントエンド環境変数関連のユーティリティ関数
 */

import { getBackendDomain, extractBackendDomainFromFrontend } from './domain-utils';

/**
 * フロントエンドビルド用の環境変数を生成
 * IaC（クラウド環境）では常にis_local=falseになる
 * @param environment 環境名
 * @param frontendDomain フロントエンドドメイン（オプション）
 * @param backendDomain バックエンドドメイン（オプション、指定されない場合は推測）
 * @returns フロントエンド環境変数オブジェクト
 */
export function generateFrontendEnvironmentVariables(
  environment: string,
  frontendDomain?: string,
  backendDomain?: string
) {
  // クラウド環境では常にlocal=false（httpsを使用）
  const isLocal = false;
  
  // バックエンドドメインの決定
  let finalBackendDomain: string;
  
  if (backendDomain) {
    finalBackendDomain = backendDomain;
  } else if (frontendDomain) {
    finalBackendDomain = extractBackendDomainFromFrontend(frontendDomain, environment);
  } else {
    // クラウド環境ではlocalhostは使用しない
    throw new Error('Either frontendDomain or backendDomain must be provided for cloud deployment');
  }
  
  return {
    VITE_BACKEND_DOMAIN: finalBackendDomain,
    VITE_IS_LOCAL: 'false', // クラウド環境では常にfalse（httpsを使用）
    VITE_BACKEND_PORT: '', // クラウド環境ではポート不要（443/80がデフォルト）
  };
}

/**
 * 環境変数の説明を生成
 * @param environment 環境名
 * @param frontendDomain フロントエンドドメイン
 * @param backendDomain バックエンドドメイン
 * @returns 説明文
 */
export function generateEnvironmentDescription(
  environment: string,
  frontendDomain?: string,
  backendDomain?: string
): string {
  const envVars = generateFrontendEnvironmentVariables(environment, frontendDomain, backendDomain);
  
  return [
    `Environment: ${environment}`,
    `Frontend Domain: ${frontendDomain || 'CloudFront default'}`,
    `Backend Domain: ${envVars.VITE_BACKEND_DOMAIN}`,
    `Protocol: https`, // クラウド環境では常にhttps
    `Port: 443/80 (default)`, // クラウド環境では標準ポート
  ].join(' | ');
}
