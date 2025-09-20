import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import { STACK_TYPES, createVpcLookupTags, createResourceName } from './config/constants';

export interface DatabaseStackProps extends cdk.StackProps {
  environment?: string;
  projectName: string;
  // Aurora Serverlessの最小インスタンス数（デフォルト: 0.5 ACU）
  minCapacity?: number;
  // Aurora Serverlessの最大インスタンス数（デフォルト: 2 ACU）
  maxCapacity?: number;
  // オートポーズの時間（分）（デフォルト: 60分）
  autoPauseMinutes?: number;
}

export class DatabaseStack extends cdk.Stack {
  public readonly cluster: rds.ServerlessCluster;
  public readonly secret: secretsmanager.Secret;
  public readonly securityGroup: ec2.SecurityGroup;
  private readonly projectName: string;

  constructor(scope: Construct, id: string, props: DatabaseStackProps) {
    super(scope, id, props);

    const environment = props.environment || 'dev';
    const minCapacity = props.minCapacity || 0.5;
    const maxCapacity = props.maxCapacity || 2;
    const autoPauseMinutes = props.autoPauseMinutes || 60;
    this.projectName = props.projectName;

    console.log(`🗄️ Creating Database Stack`);
    console.log(`   Min Capacity: ${minCapacity} ACU`);
    console.log(`   Max Capacity: ${maxCapacity} ACU`);
    console.log(`   Auto Pause: ${autoPauseMinutes} minutes`);

    // VPCを既存のものから取得（NetworkStackで作成されたものを想定）
    const vpc = this.getVpc(environment);

    // データベース用のサブネットグループを作成
    const subnetGroup = new rds.SubnetGroup(this, 'DatabaseSubnetGroup', {
      description: `${this.projectName} ${environment} Database Subnet Group`,
      vpc: vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      subnetGroupName: createResourceName(this.projectName, environment, 'db-subnet-group'),
    });

    // データベース用のセキュリティグループを作成
    this.securityGroup = new ec2.SecurityGroup(this, 'DatabaseSecurityGroup', {
      vpc: vpc,
      description: `${this.projectName} ${environment} Database Security Group`,
      securityGroupName: createResourceName(this.projectName, environment, 'db-sg'),
    });

    // PostgreSQLポート（5432）への接続を許可
    this.securityGroup.addIngressRule(
      ec2.Peer.ipv4(vpc.vpcCidrBlock),
      ec2.Port.tcp(5432),
      'Allow PostgreSQL access from VPC'
    );

    // データベース認証情報用のSecret Managerシークレットを作成
    this.secret = new secretsmanager.Secret(this, 'DatabaseSecret', {
      secretName: createResourceName(this.projectName, environment, 'db-credentials'),
      description: `${this.projectName} ${environment} PostgreSQL credentials`,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: 'postgres' }),
        generateStringKey: 'password',
        excludeCharacters: '"@/\\\'',
        passwordLength: 32,
      },
    });

    // Aurora Serverless v2クラスターを作成
    this.cluster = new rds.ServerlessCluster(this, 'DatabaseCluster', {
      engine: rds.DatabaseClusterEngine.auroraPostgres({
        version: rds.AuroraPostgresEngineVersion.VER_15_4,
      }),
      clusterIdentifier: createResourceName(this.projectName, environment, 'db-cluster'),
      credentials: rds.Credentials.fromSecret(this.secret),
      vpc: vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [this.securityGroup],
      subnetGroup: subnetGroup,
      scaling: {
        autoPause: cdk.Duration.minutes(autoPauseMinutes),
        minCapacity: this.getCapacityUnit(minCapacity),
        maxCapacity: this.getCapacityUnit(maxCapacity),
      },
      defaultDatabaseName: 'maindb',
      enableDataApi: true,
      deletionProtection: environment === 'prod', // 本番環境では削除保護を有効
      removalPolicy: environment === 'prod' ? cdk.RemovalPolicy.SNAPSHOT : cdk.RemovalPolicy.DESTROY,
      backupRetention: environment === 'prod' ? cdk.Duration.days(30) : cdk.Duration.days(7),
    });

    // 出力
    new cdk.CfnOutput(this, 'ClusterIdentifier', {
      value: this.cluster.clusterIdentifier,
      description: 'Aurora Serverless PostgreSQL Cluster Identifier',
      exportName: `${this.stackName}-ClusterIdentifier`,
    });

    new cdk.CfnOutput(this, 'ClusterEndpoint', {
      value: this.cluster.clusterEndpoint.hostname,
      description: 'Aurora Serverless PostgreSQL Cluster Endpoint',
      exportName: `${this.stackName}-ClusterEndpoint`,
    });

    new cdk.CfnOutput(this, 'ClusterPort', {
      value: this.cluster.clusterEndpoint.port.toString(),
      description: 'Aurora Serverless PostgreSQL Cluster Port',
      exportName: `${this.stackName}-ClusterPort`,
    });

    new cdk.CfnOutput(this, 'SecretArn', {
      value: this.secret.secretArn,
      description: 'Database credentials secret ARN',
      exportName: `${this.stackName}-SecretArn`,
    });

    new cdk.CfnOutput(this, 'SecretName', {
      value: this.secret.secretName,
      description: 'Database credentials secret name',
      exportName: `${this.stackName}-SecretName`,
    });

    new cdk.CfnOutput(this, 'DatabaseName', {
      value: 'maindb',
      description: 'Default database name',
      exportName: `${this.stackName}-DatabaseName`,
    });

    new cdk.CfnOutput(this, 'SecurityGroupId', {
      value: this.securityGroup.securityGroupId,
      description: 'Database security group ID',
      exportName: `${this.stackName}-SecurityGroupId`,
    });

    // タグを追加
    cdk.Tags.of(this).add('Project', this.projectName);
    cdk.Tags.of(this).add('Environment', environment);
    cdk.Tags.of(this).add('StackType', STACK_TYPES.DATABASE || 'Database');
    cdk.Tags.of(this).add('MinCapacity', minCapacity.toString());
    cdk.Tags.of(this).add('MaxCapacity', maxCapacity.toString());
  }

  private getVpc(environment: string): ec2.IVpc {
    // NetworkStackで作成されたVPCを取得
    return ec2.Vpc.fromLookup(this, 'ImportedVpc', {
      tags: createVpcLookupTags(this.projectName, environment),
    });
  }

  private getCapacityUnit(acu: number): rds.AuroraCapacityUnit {
    // Aurora Capacity Units (ACU) を対応する定数にマッピング
    if (acu <= 0.5) return rds.AuroraCapacityUnit.ACU_2;
    if (acu <= 1) return rds.AuroraCapacityUnit.ACU_2;
    if (acu <= 2) return rds.AuroraCapacityUnit.ACU_2;
    if (acu <= 4) return rds.AuroraCapacityUnit.ACU_4;
    if (acu <= 8) return rds.AuroraCapacityUnit.ACU_8;
    if (acu <= 16) return rds.AuroraCapacityUnit.ACU_16;
    if (acu <= 32) return rds.AuroraCapacityUnit.ACU_32;
    if (acu <= 64) return rds.AuroraCapacityUnit.ACU_64;
    if (acu <= 192) return rds.AuroraCapacityUnit.ACU_192;
    return rds.AuroraCapacityUnit.ACU_384;
  }
}
