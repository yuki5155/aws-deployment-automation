import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';

export interface NetworkStackProps extends cdk.StackProps {
  costLevel?: 'minimal' | 'standard' | 'high-availability';
  environment?: string;
  projectName: string;
}

export class NetworkStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;

  constructor(scope: Construct, id: string, props: NetworkStackProps) {
    super(scope, id, props);

    const costLevel = props.costLevel || 'standard';
    const environment = props.environment || 'dev';
    const { projectName } = props;
    
    // コストレベルに応じたVPC構成を決定
    const vpcConfig = this.getVpcConfiguration(costLevel);

    // VPCを作成
    this.vpc = new ec2.Vpc(this, 'MainVpc', {
      ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
      maxAzs: vpcConfig.maxAzs,
      subnetConfiguration: vpcConfig.subnetConfiguration,
      enableDnsHostnames: true,
      enableDnsSupport: true,
      natGateways: vpcConfig.natGateways,
    });

    // タグを追加
    cdk.Tags.of(this.vpc).add('Name', `${projectName}-${environment}-Vpc`);
    cdk.Tags.of(this.vpc).add('CostLevel', costLevel);
    cdk.Tags.of(this.vpc).add('Environment', environment);
    cdk.Tags.of(this.vpc).add('Project', projectName);

    // VPCエンドポイントの作成（Secrets Manager用）
    this.createVpcEndpoints();

    // 出力
    new cdk.CfnOutput(this, 'VpcId', {
      value: this.vpc.vpcId,
      description: 'VPC ID',
    });

    new cdk.CfnOutput(this, 'CostLevel', {
      value: costLevel,
      description: 'Cost optimization level',
    });

    new cdk.CfnOutput(this, 'Environment', {
      value: environment,
      description: 'Environment name',
    });

    // サブネット情報も出力
    new cdk.CfnOutput(this, 'PublicSubnetIds', {
      value: this.vpc.publicSubnets.map(subnet => subnet.subnetId).join(','),
      description: 'Public subnet IDs',
    });

    new cdk.CfnOutput(this, 'PrivateSubnetIds', {
      value: this.vpc.privateSubnets.map(subnet => subnet.subnetId).join(','),
      description: 'Private subnet IDs',
    });
  }

  private getVpcConfiguration(costLevel: string) {
    switch (costLevel) {
      case 'minimal':
        // 最小構成: パブリックサブネットのみ（NATゲートウェイなし）
        // ECSタスクはパブリックサブネットで実行、コスト最小
        return {
          maxAzs: 2,
          natGateways: 0,
          subnetConfiguration: [
            {
              cidrMask: 24,
              name: 'public-subnet',
              subnetType: ec2.SubnetType.PUBLIC
            }
          ]
        };

      case 'standard':
        // 標準構成: パブリック x2 + プライベート x1（NATゲートウェイ x1）
        // ALB用パブリック、ECSタスク用プライベート、コスト効率重視
        return {
          maxAzs: 2,
          natGateways: 1,
          subnetConfiguration: [
            {
              cidrMask: 24,
              name: 'public-subnet',
              subnetType: ec2.SubnetType.PUBLIC
            },
            {
              cidrMask: 24,
              name: 'private-subnet',
              subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS
            }
          ]
        };

      case 'high-availability':
        // 高可用性構成: パブリック x2 + プライベート x2（NATゲートウェイ x2）
        // 各AZにNATゲートウェイ、完全冗長化、高可用性重視
        return {
          maxAzs: 2,
          natGateways: 2,
          subnetConfiguration: [
            {
              cidrMask: 24,
              name: 'public-subnet',
              subnetType: ec2.SubnetType.PUBLIC
            },
            {
              cidrMask: 24,
              name: 'private-subnet',
              subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS
            }
          ]
        };

      default:
        throw new Error(`Unknown cost level: ${costLevel}`);
    }
  }

  private createVpcEndpoints() {
    // セキュリティグループを作成（VPCエンドポイント用）
    const vpcEndpointSecurityGroup = new ec2.SecurityGroup(this, 'VpcEndpointSecurityGroup', {
      vpc: this.vpc,
      description: 'Security group for VPC endpoints',
      allowAllOutbound: false,
    });

    // HTTPSトラフィックを許可（VPC CIDR範囲から）
    vpcEndpointSecurityGroup.addIngressRule(
      ec2.Peer.ipv4(this.vpc.vpcCidrBlock),
      ec2.Port.tcp(443),
      'Allow HTTPS traffic from VPC'
    );

    // サブネット設定を決定（プライベートサブネットがあればプライベート、なければパブリック）
    const hasPrivateSubnets = this.vpc.privateSubnets.length > 0;
    const subnetSelection = hasPrivateSubnets 
      ? { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }
      : { subnetType: ec2.SubnetType.PUBLIC };

    // Secrets Manager VPCエンドポイントを作成
    this.vpc.addInterfaceEndpoint('SecretsManagerEndpoint', {
      service: ec2.InterfaceVpcEndpointAwsService.SECRETS_MANAGER,
      subnets: subnetSelection,
      securityGroups: [vpcEndpointSecurityGroup],
      privateDnsEnabled: true,
    });

    console.log(`✅ VPC Endpoints created for Secrets Manager in ${hasPrivateSubnets ? 'private' : 'public'} subnets`);
  }
} 