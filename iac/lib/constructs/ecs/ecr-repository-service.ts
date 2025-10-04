import { Construct } from 'constructs';
import * as cdk from 'aws-cdk-lib';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import { IEcrRepositoryDomain } from '../../domains/ecs/ecr-repository-domain';
import { BaseConstruct } from '../base/base-construct';

export interface EcrRepositoryServiceProps {
  readonly repositoryDomain: IEcrRepositoryDomain;
}

export class EcrRepositoryService extends BaseConstruct<EcrRepositoryServiceProps, ecr.Repository> {
  public readonly repository: ecr.Repository;
  private readonly repositoryDomain: IEcrRepositoryDomain;

  constructor(scope: Construct, id: string, props: EcrRepositoryServiceProps) {
    super(scope, id, props);
    this.repositoryDomain = props.repositoryDomain;
    
    // リソースを作成
    this.repository = this.createResource(props);
  }

  /**
   * ECRリポジトリリソースを作成
   * 注意: 子のConstruct IDは親と同じにして、階層を浅くする
   */
  protected createResource(props: EcrRepositoryServiceProps): ecr.Repository {
    const repository = new ecr.Repository(this, this.node.id, {
      repositoryName: props.repositoryDomain.getRepositoryName(),
      removalPolicy: props.repositoryDomain.removalPolicy,
      autoDeleteImages: props.repositoryDomain.autoDeleteImages,
      imageScanOnPush: props.repositoryDomain.imageScanOnPush,
      lifecycleRules: props.repositoryDomain.lifecycleRules,
    });
    
    // ドメインで定義されたタグを適用
    Object.entries(props.repositoryDomain.tags).forEach(([key, value]) => {
      cdk.Tags.of(repository).add(key, value);
    });
    
    return repository;
  }

  /**
   * Props検証
   */
  protected validateProps(props: EcrRepositoryServiceProps): void {
    this.validateRequiredFields(props, ['repositoryDomain']);
  }

  public getRepositoryName(): string {
    return this.repositoryDomain.getRepositoryName();
  }

  public getRepositoryArn(): string {
    return this.repository.repositoryArn;
  }

  public getRepositoryUri(): string {
    return this.repository.repositoryUri;
  }

  /**
   * 静的ファクトリーメソッド：簡単にリポジトリを作成
   */
  public static build(
    scope: Construct, 
    id: string, 
    repositoryDomain: IEcrRepositoryDomain
  ): EcrRepositoryService {
    return new EcrRepositoryService(scope, id, {
      repositoryDomain,
    });
  }
}

