import * as cdk from 'aws-cdk-lib';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import { BackendStackProps } from '../../backend-stack';
import { createEcrRepositoryName } from '../../config/constants';

export interface IEcrRepositoryDomain {
  readonly environment: string;
  readonly projectName: string;
  readonly serviceName: string;
  readonly removalPolicy: cdk.RemovalPolicy;
  readonly autoDeleteImages: boolean;
  readonly imageScanOnPush: boolean;
  readonly lifecycleRules: ecr.LifecycleRule[];
  readonly tags: Record<string, string>;
  getRepositoryName(): string;
}

export class EcrRepositoryDomain implements IEcrRepositoryDomain {
  public readonly environment: string;
  public readonly projectName: string;
  public readonly serviceName: string;
  public readonly removalPolicy: cdk.RemovalPolicy;
  public readonly autoDeleteImages: boolean;
  public readonly imageScanOnPush: boolean;
  public readonly lifecycleRules: ecr.LifecycleRule[];
  public readonly tags: Record<string, string>;

  constructor(props: BackendStackProps, serviceName: string = 'backend') {
    this.environment = props.environment || 'dev';
    this.projectName = props.projectName;
    this.serviceName = serviceName;
    
    // ビジネスルール: 全環境でDESTROY（開発効率優先）
    this.removalPolicy = cdk.RemovalPolicy.DESTROY;
    
    // ビジネスルール: 全環境で有効（ストレージコスト管理）
    this.autoDeleteImages = true;
    
    // ビジネスルール: セキュリティのため全環境で有効
    this.imageScanOnPush = true;
    
    // ビジネスルール: 最新10個のイメージを保持（ストレージ最適化）
    this.lifecycleRules = [
      {
        description: 'Keep last 10 images',
        maxImageCount: 10,
      },
    ];
    
    this.tags = {
      'CreatedBy': 'automation-deploy-template',
      'TemplateVersion': '1.0',
      'Component': 'Backend',
      'Project': this.projectName,
      'Environment': this.environment,
      'ServiceName': this.serviceName,
    };
  }

  /**
   * ECRリポジトリ名を取得
   * 既存の命名規則関数を使用
   */
  public getRepositoryName(): string {
    return createEcrRepositoryName(this.projectName, this.environment);
  }
}
