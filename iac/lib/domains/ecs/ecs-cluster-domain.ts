import { BackendStackProps } from '../../backend-stack';
import { createEcsClusterName } from '../../config/constants';

export interface IEcsClusterDomain {
  readonly environment: string;
  readonly projectName: string;
  getClusterName(): string;
  shouldEnableContainerInsights(): boolean;
}

export class EcsClusterDomain implements IEcsClusterDomain {
  public readonly environment: string;
  public readonly projectName: string;

  constructor(props: BackendStackProps) {
    this.environment = props.environment || 'dev';
    this.projectName = props.projectName;
  }

  /**
   * ECSクラスター名を取得
   * 既存の命名規則関数を使用
   */
  public getClusterName(): string {
    return createEcsClusterName(this.projectName, this.environment);
  }

  /**
   * Container Insightsを有効にすべきかどうかを判定
   * ビジネスルール: 本番環境では必須、開発環境ではオプション
   */
  public shouldEnableContainerInsights(): boolean {
    return this.environment === 'prod';
  }
}