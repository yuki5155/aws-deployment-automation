import { Construct } from 'constructs';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { IEcsClusterDomain } from '../../domains/ecs/ecs-cluster-domain';
import { BaseConstruct } from '../base/base-construct';

export interface EcsClusterServiceProps {
  readonly clusterDomain: IEcsClusterDomain;
  readonly vpc: ec2.IVpc;
}

export class EcsClusterService extends BaseConstruct<EcsClusterServiceProps, ecs.Cluster> {
  public readonly cluster: ecs.Cluster;
  private readonly clusterDomain: IEcsClusterDomain;
  private readonly parentScope: Construct;

  constructor(scope: Construct, id: string, props: EcsClusterServiceProps) {
    super(scope, id, props);
    this.parentScope = scope;
    this.clusterDomain = props.clusterDomain;
    
    // リソースを作成
    this.cluster = this.createResource(props);
  }

  /**
   * ECSクラスターリソースを作成
   * 既存のCloudFormation IDと一致させるため、親scopeに直接作成
   */
  protected createResource(props: EcsClusterServiceProps): ecs.Cluster {
    return new ecs.Cluster(this.parentScope, this.node.id, {
      clusterName: this.clusterDomain.getClusterName(),
      vpc: props.vpc,
      containerInsights: this.clusterDomain.shouldEnableContainerInsights(),
      enableFargateCapacityProviders: true,
    });
  }

  /**
   * Props検証
   */
  protected validateProps(props: EcsClusterServiceProps): void {
    this.validateRequiredFields(props, ['clusterDomain', 'vpc']);
  }

  public getClusterName(): string {
    return this.clusterDomain.getClusterName();
  }

  public getClusterArn(): string {
    return this.cluster.clusterArn;
  }

  /**
   * 静的ファクトリーメソッド：簡単にクラスターを作成
   */
  public static build(
    scope: Construct, 
    id: string, 
    clusterDomain: IEcsClusterDomain, 
    vpc: ec2.IVpc
  ): EcsClusterService {
    return new EcsClusterService(scope, id, {
      clusterDomain,
      vpc,
    });
  }
}