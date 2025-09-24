import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as certificatemanager from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53targets from 'aws-cdk-lib/aws-route53-targets';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as customresources from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';

/**
 * CloudFormation Stack Outputsを取得するためのユーティリティクラス
 */
class StackOutputResolver {
  private readonly scope: Construct;
  private readonly stackName: string;
  private readonly region: string;
  private readonly account: string;
  private readonly stackLookup: customresources.AwsCustomResource;

  constructor(scope: Construct, stackName: string, region: string, account: string) {
    this.scope = scope;
    this.stackName = stackName;
    this.region = region;
    this.account = account;
    this.stackLookup = this.createStackLookup();
  }

  /**
   * Stack Outputsを取得するCustom Resourceを作成
   */
  private createStackLookup(): customresources.AwsCustomResource {
    return new customresources.AwsCustomResource(this.scope, 'DatabaseStackLookup', {
      onCreate: {
        service: 'CloudFormation',
        action: 'describeStacks',
        parameters: {
          StackName: this.stackName
        },
        physicalResourceId: customresources.PhysicalResourceId.of('database-stack-lookup')
      },
      onUpdate: {
        service: 'CloudFormation',
        action: 'describeStacks',
        parameters: {
          StackName: this.stackName
        },
        physicalResourceId: customresources.PhysicalResourceId.of('database-stack-lookup')
      },
      policy: customresources.AwsCustomResourcePolicy.fromStatements([
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: [
            'cloudformation:DescribeStacks'
          ],
          resources: [`arn:aws:cloudformation:${this.region}:${this.account}:stack/${this.stackName}/*`]
        })
      ])
    });
  }

  /**
   * Stack OutputからOutputKey名を指定して値を取得
   * CDKのCustom Resourceでは配列インデックスが最も確実
   */
  getOutputValue(outputKey: string): string {
    // あなたの提案通り、配列インデックスを使用（最もシンプル）
    const outputMapping: { [key: string]: number } = {
      'ClusterEndpoint': 0,
      'ClusterIdentifier': 1, 
      'ClusterPort': 2,
      'DatabaseName': 3,
      'SecretArn': 4,
      'SecurityGroupId': 5,
      'ClusterArn': 6
    };
    
    const index = outputMapping[outputKey];
    if (index === undefined) {
      throw new Error(`Unknown output key: ${outputKey}`);
    }
    
    // CDKドキュメントの例：'Buckets.0.Name' に準拠
    return this.stackLookup.getResponseField(`Stacks.0.Outputs.${index}.OutputValue`);
  }
}
import { STACK_TYPES, createEcrRepositoryName, createEcsClusterName, createEcsServiceName, createEcsTaskDefinitionName, createLogGroupName, createVpcLookupTags } from './config/constants';
import { getCorsEnvironmentConfig } from './utils/cors-utils';
import { extractRootDomain } from './utils/domain-utils';

export interface BackendStackProps extends cdk.StackProps {
  environment?: string;
  domainName?: string;
  imageTag?: string;
  containerPort?: number;
  cpu?: number;
  memory?: number;
  desiredCount?: number;
  projectName: string;
  // データベースStackからの情報（オプション）
  databaseStackName?: string;
}

export class BackendStack extends cdk.Stack {
  public readonly ecrRepository: ecr.IRepository;
  public readonly cluster?: ecs.Cluster;
  public readonly service?: ecs.FargateService;
  public readonly loadBalancer?: elbv2.ApplicationLoadBalancer;
  private certificateArn?: string;
  private hostedZone?: route53.IHostedZone;
  private readonly projectName: string;

  constructor(scope: Construct, id: string, props: BackendStackProps) {
    super(scope, id, props);

    const environment = props.environment || 'dev';
    const imageTag = props.imageTag || 'latest';
    const containerPort = props.containerPort || 8000;
    const cpu = props.cpu || 256;
    const memory = props.memory || 512;
    const desiredCount = props.desiredCount || 1;
    this.projectName = props.projectName;

    // ECSサービスの期待インスタンス数を取得（デフォルト: 本番は2、その他は1）
    const defaultDesiredCount = environment === 'prod' ? 2 : 1;
    const finalDesiredCount = desiredCount || defaultDesiredCount;
    console.log(`ECS desired count: ${finalDesiredCount}`);

    // ECRリポジトリ名を環境に基づいて生成
    const ecrRepositoryName = createEcrRepositoryName(this.projectName, environment);

    // ECRリポジトリを作成または取得
    const { repository, isNewRepository } = this.createOrGetRepository(ecrRepositoryName);
    this.ecrRepository = repository;

    // イメージの存在確認（リポジトリが新規作成の場合はイメージなし）
    // Force recreate または images があることが明示的に指定されている場合は、新リポジトリでもフルデプロイ
    const hasImages = this.checkRepositoryImages(ecrRepositoryName);

    // イメージがない場合の処理
    if (!hasImages) {
      console.log(`🏗️ First deployment detected: Creating ECR repository only`);
      console.log(`ℹ️ ECS resources will be created after you push a Docker image`);
      
      new cdk.CfnOutput(this, 'RepositoryUri', {
        value: this.ecrRepository.repositoryUri,
        description: 'ECR Repository URI - Push your Docker image here',
      });

      new cdk.CfnOutput(this, 'DeploymentMode', {
        value: 'ECR-ONLY (First deployment)',
        description: 'Only ECR repository created. Push images and redeploy to create ECS resources.',
      });

      new cdk.CfnOutput(this, 'NextSteps', {
        value: [
          '1. Build: docker build -f backend/dockers/Dockerfile.prod -t ' + ecrRepositoryName + ' .',
          '2. Tag: docker tag ' + ecrRepositoryName + ':latest ' + this.ecrRepository.repositoryUri + ':latest',
          '3. Login: aws ecr get-login-password --region ap-northeast-1 | docker login --username AWS --password-stdin ' + this.ecrRepository.repositoryUri.split('/')[0],
          '4. Push: docker push ' + this.ecrRepository.repositoryUri + ':latest',
          '5. Redeploy: Re-run the CDK deployment to create ECS resources'
        ].join(' && '),
        description: 'Commands to build, push image, and complete deployment',
      });

      new cdk.CfnOutput(this, 'QuickStart', {
        value: `cd /path/to/your/project && aws ecr get-login-password --region ap-northeast-1 | docker login --username AWS --password-stdin ${this.ecrRepository.repositoryUri.split('/')[0]} && docker build -f backend/dockers/Dockerfile.prod -t ${ecrRepositoryName} . && docker tag ${ecrRepositoryName}:latest ${this.ecrRepository.repositoryUri}:latest && docker push ${this.ecrRepository.repositoryUri}:latest`,
        description: 'Quick start command (run from project root)',
      });

      // ECRのみの場合は基本リソースのみ作成
      // CloudWatchログループを作成（スタックがスキップされないため）
      const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
        logGroupName: createLogGroupName(this.projectName, environment),
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      });
      
      return;
    }

    // ドメイン名がある場合のSSL/TLS設定
    if (props.domainName) {
      this.setupSSLAndDomain(props.domainName);
    } else {
      console.log(`❌ No domain name provided. Deploying without SSL.`);
    }

    // VPCを既存のものから取得（NetworkStackで作成されたものを想定）
    const vpc = this.getVpc(environment);

    // ECSクラスターを作成
    this.cluster = new ecs.Cluster(this, 'BackendCluster', {
      clusterName: createEcsClusterName(this.projectName, environment),
      vpc: vpc,
      enableFargateCapacityProviders: true,
    });

    // CloudWatchログループを作成
    const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: createLogGroupName(this.projectName, environment),
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Secret Managerからシークレットを取得する権限を持つタスクロールを作成
    const taskRole = new iam.Role(this, 'BackendTaskRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      description: 'Task role for backend ECS service',
    });

    // Secret Manager読み取り権限を追加（RDS自動生成シークレット用）
    taskRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'secretsmanager:GetSecretValue',
        'secretsmanager:DescribeSecret'
      ],
      resources: [
        // RDS自動生成シークレット（通常のパターン）
        `arn:aws:secretsmanager:${this.region}:${this.account}:secret:rds-db-credentials/*`,
        // プロジェクト固有のシークレット
        `arn:aws:secretsmanager:${this.region}:${this.account}:secret:${this.projectName}-${environment}-*`,
        // CDKが生成するシークレット（より広範なパターン）
        `arn:aws:secretsmanager:${this.region}:${this.account}:secret:${this.projectName}*`,
        // 実際のシークレットARNパターンも追加
        `arn:aws:secretsmanager:${this.region}:${this.account}:secret:*DatabaseStack*`,
      ],
    }));

    // RDS Data API permissions will be added later when database config is available

    // ECSタスク実行ロールを作成（Secrets Manager用）
    const executionRole = new iam.Role(this, 'BackendExecutionRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      description: 'Execution role for backend ECS tasks (for secrets and ECR access)',
    });

    // 基本的なECSタスク実行権限
    executionRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy')
    );

    // Secrets Manager読み取り権限（タスク実行ロール用）
    executionRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'secretsmanager:GetSecretValue',
        'secretsmanager:DescribeSecret'
      ],
      resources: [
        // すべてのシークレットへのアクセス（タスク実行時に必要）
        `arn:aws:secretsmanager:${this.region}:${this.account}:secret:*`,
      ],
    }));

    // RDS Data API permissions will be added later when database config is available

    // アプリケーション用タスク定義を作成
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'BackendTaskDefinition', {
      family: createEcsTaskDefinitionName(this.projectName, environment),
      cpu: cpu,
      memoryLimitMiB: memory,
      taskRole: taskRole,
      executionRole: executionRole,
    });

    // マイグレーション専用タスク定義を作成
    const migrationTaskDefinition = new ecs.FargateTaskDefinition(this, 'MigrationTaskDefinition', {
      family: `${createEcsTaskDefinitionName(this.projectName, environment)}-migration`,
      cpu: 256, // Minimal resources for migration
      memoryLimitMiB: 512,
      taskRole: taskRole,
      executionRole: executionRole,
    });

    // データベース情報を取得（データベーススタックがデプロイされている場合）
    const databaseConfig = this.getDatabaseConfig(environment, props.databaseStackName);
    const hasDatabaseConfig = databaseConfig.environmentVariables && Object.keys(databaseConfig.environmentVariables).length > 0;

    // RDS Data API permissions を設定（データベースが利用可能な場合のみ）
    if (hasDatabaseConfig && databaseConfig.clusterArn) {
      console.log(`✅ Configuring RDS Data API permissions for cluster: ${databaseConfig.clusterArn}`);
      
      // Use actual cluster ARN for more secure IAM policies
      const rdsDataApiResources = [databaseConfig.clusterArn];
      
      // Update the IAM policies to use the actual cluster ARN
      this.updateRdsDataApiPermissions(taskRole, executionRole, rdsDataApiResources);
    } else {
      console.log(`ℹ️ Database not configured - skipping RDS Data API permissions`);
    }

    // マイグレーション専用コンテナを追加（データベースがある場合のみ）
    let migrationContainer;
    if (hasDatabaseConfig) {
      migrationContainer = migrationTaskDefinition.addContainer('migration-container', {
        image: ecs.ContainerImage.fromEcrRepository(this.ecrRepository, imageTag),
        containerName: 'migration-runner',
        logging: ecs.LogDrivers.awsLogs({
          streamPrefix: 'migration',
          logGroup: logGroup,
        }),
        environment: {
          ENV: environment,
          // データベース接続情報
          ...(databaseConfig.environmentVariables || {}),
        },
        secrets: databaseConfig.secrets,
        // Migration-only command
        command: ['python', 'scripts/migrate_only.py'],
      });
      console.log(`✅ Migration task configured for database`);
    } else {
      // No database - create dummy migration container that just exits successfully
      migrationContainer = migrationTaskDefinition.addContainer('no-migration-container', {
        image: ecs.ContainerImage.fromEcrRepository(this.ecrRepository, imageTag),
        containerName: 'no-migration-runner',
        logging: ecs.LogDrivers.awsLogs({
          streamPrefix: 'no-migration',
          logGroup: logGroup,
        }),
        environment: {
          ENV: environment,
          NO_DATABASE_MODE: 'true',
        },
        // No-op command for no database scenarios
        command: ['sh', '-c', 'echo "✅ No database configured - skipping migrations" && exit 0'],
      });
      console.log(`ℹ️ No database detected - migration task will be no-op`);
    }

    // アプリケーション用コンテナを追加
    const container = taskDefinition.addContainer('backend-container', {
      image: ecs.ContainerImage.fromEcrRepository(this.ecrRepository, imageTag),
      containerName: 'fastapi-backend',
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'backend',
        logGroup: logGroup,
      }),
      environment: {
        ENV: environment,
        PORT: containerPort.toString(),
        SKIP_MIGRATIONS: 'true', // Skip migrations in app container
        DEPLOYMENT_TIMESTAMP: new Date().toISOString(), // Track deployment time
        // CORS設定（ドメインベース）
        ...this.buildCorsEnvironmentConfig(environment, props.domainName),
        // データベース接続情報
        ...(databaseConfig.environmentVariables || {}),
      },
      secrets: databaseConfig.secrets,
      // Direct uvicorn command - no migration startup
      command: ['uvicorn', 'app.main:app', '--host', '0.0.0.0', '--port', containerPort.toString()],
      healthCheck: {
        command: ['CMD-SHELL', `curl -f http://localhost:${containerPort}/health/ready || exit 1`],
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5), // Simple check - faster timeout
        retries: 3, // More retries for stability
        startPeriod: cdk.Duration.seconds(90), // Reasonable startup time
      },
    });

    container.addPortMappings({
      containerPort: containerPort,
      protocol: ecs.Protocol.TCP,
    });

    // Application Load Balancerを作成
    this.loadBalancer = new elbv2.ApplicationLoadBalancer(this, 'BackendLoadBalancer', {
      vpc: vpc,
      internetFacing: true,
      loadBalancerName: `${this.projectName}-${environment}-backend-alb`,
    });

    // ターゲットグループを作成
    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'BackendTargetGroup', {
      port: containerPort,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      vpc: vpc,
      targetGroupName: `${this.projectName}-${environment}-backend-tg`,
      healthCheck: {
        enabled: true,
        path: '/health/ready', // Simple endpoint without DB checks
        protocol: elbv2.Protocol.HTTP,
        port: containerPort.toString(),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3, // Faster failure detection
        timeout: cdk.Duration.seconds(10), // Reduced timeout for simple check
        interval: cdk.Duration.seconds(30), // Regular checks
        healthyHttpCodes: '200',
      },
    });

    // ECS Fargateサービスを作成
    this.service = new ecs.FargateService(this, 'BackendService', {
      cluster: this.cluster,
      taskDefinition: taskDefinition,
      serviceName: createEcsServiceName(this.projectName, environment),
      desiredCount: finalDesiredCount,
      assignPublicIp: true, // 一時的にすべての環境でパブリックIP割り当て
      vpcSubnets: {
        subnetType: ec2.SubnetType.PUBLIC, // 一時的にすべての環境でパブリックサブネット使用
      },
      enableExecuteCommand: true,
      minHealthyPercent: 50, // Keep some instances healthy during deployment
      maxHealthyPercent: 200, // Allow scaling during deployment
      circuitBreaker: { rollback: true }, // Enable automatic rollback
      healthCheckGracePeriod: cdk.Duration.seconds(180), // Increased grace period for DB startup
    });

    // サービスをターゲットグループに関連付け
    this.service.attachToApplicationTargetGroup(targetGroup);

    // リスナーを設定
    if (this.certificateArn && props.domainName) {
      // HTTPSリスナー
      const httpsListener = this.loadBalancer.addListener('HttpsListener', {
        port: 443,
        protocol: elbv2.ApplicationProtocol.HTTPS,
        certificates: [
          elbv2.ListenerCertificate.fromCertificateManager(
            certificatemanager.Certificate.fromCertificateArn(this, 'Certificate', this.certificateArn)
          )
        ],
        defaultTargetGroups: [targetGroup],
      });

      // HTTPからHTTPSへのリダイレクト
      this.loadBalancer.addListener('HttpListener', {
        port: 80,
        protocol: elbv2.ApplicationProtocol.HTTP,
        defaultAction: elbv2.ListenerAction.redirect({
          protocol: 'HTTPS',
          port: '443',
          permanent: true,
        }),
      });

      // Route53レコードを作成
      if (this.hostedZone) {
        const hostedZone = this.hostedZone;
        new route53.ARecord(this, 'BackendAliasRecord', {
          zone: hostedZone,
          recordName: props.domainName.split('.')[0], // サブドメイン部分を取得
          target: route53.RecordTarget.fromAlias(new route53targets.LoadBalancerTarget(this.loadBalancer)),
        });
      }
    } else {
      // HTTPリスナーのみ
      this.loadBalancer.addListener('HttpListener', {
        port: 80,
        protocol: elbv2.ApplicationProtocol.HTTP,
        defaultTargetGroups: [targetGroup],
      });
    }

    // 出力
    new cdk.CfnOutput(this, 'LoadBalancerDNS', {
      value: this.loadBalancer.loadBalancerDnsName,
      description: 'Load Balancer DNS Name',
    });

    new cdk.CfnOutput(this, 'RepositoryUri', {
      value: this.ecrRepository.repositoryUri,
      description: 'ECR Repository URI',
    });

    new cdk.CfnOutput(this, 'ClusterName', {
      value: this.cluster.clusterName,
      description: 'ECS Cluster Name',
    });

    new cdk.CfnOutput(this, 'ServiceName', {
      value: this.service.serviceName,
      description: 'ECS Service Name',
    });

    new cdk.CfnOutput(this, 'MigrationTaskDefinitionArn', {
      value: migrationTaskDefinition.taskDefinitionArn,
      description: hasDatabaseConfig ? 'Migration Task Definition ARN (Database mode)' : 'Migration Task Definition ARN (No-database mode)',
      exportName: `${this.stackName}-MigrationTaskDefinition`,
    });

    new cdk.CfnOutput(this, 'DatabaseMode', {
      value: hasDatabaseConfig ? 'ENABLED' : 'DISABLED',
      description: 'Database configuration status',
      exportName: `${this.stackName}-DatabaseMode`,
    });

    if (props.domainName) {
      new cdk.CfnOutput(this, 'BackendUrl', {
        value: `https://${props.domainName}`,
        description: 'Backend API URL',
      });
    }
  }

  private createOrGetRepository(repositoryName: string): { repository: ecr.IRepository; isNewRepository: boolean } {
    // ECRリポジトリは常に新規作成（CloudFormationリソースとして管理するため）
    // 既存リポジトリがある場合、CDK deployは自動的に既存を使用する
    console.log(`🏗️ Creating ECR repository as CloudFormation resource: ${repositoryName}`);
    return this.createNewRepository(repositoryName);
  }



  private createNewRepository(repositoryName: string): { repository: ecr.IRepository; isNewRepository: boolean } {
    const environment = this.node.tryGetContext('environment') || 'dev';
    
    const newRepository = new ecr.Repository(this, 'BackendRepository', {
      repositoryName: repositoryName,
      removalPolicy: environment === 'prod' ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
      autoDeleteImages: environment !== 'prod', // 本番以外でのみ自動削除
      imageScanOnPush: true,
      lifecycleRules: [
        {
          description: 'Keep last 10 images',
          maxImageCount: 10,
        },
      ],
      // このテンプレートで作成されたことを示すタグを追加
    });

    // テンプレート識別用のタグを追加
    cdk.Tags.of(newRepository).add('CreatedBy', 'automation-deploy-template');
    cdk.Tags.of(newRepository).add('TemplateVersion', '1.0');
    cdk.Tags.of(newRepository).add('Component', 'Backend');
    cdk.Tags.of(newRepository).add('Project', this.projectName);
    
    console.log(`🆕 Created new repository with template tags: ${repositoryName}`);
    return { repository: newRepository, isNewRepository: true };
  }

  private checkRepositoryImages(repositoryName: string): boolean {
    // Context から明示的にイメージの存在を確認
    const hasImages = this.node.tryGetContext('hasImages');
    const repositoryExists = this.node.tryGetContext('repositoryExists');
    const forceRecreate = this.node.tryGetContext('forceRecreateRepository');
    
    console.log(`🔍 Image existence check: hasImages=${hasImages}, repositoryExists=${repositoryExists}, forceRecreate=${forceRecreate}`);
    
    // Force recreate = 常にフルデプロイ
    if (forceRecreate === 'true' || forceRecreate === true) {
      console.log(`🔄 Force recreate enabled - deploying full infrastructure regardless of image status`);
      return true;
    }
    
    if (hasImages === 'false' || hasImages === false) {
      console.log(`❌ No images found in repository ${repositoryName}`);
      console.log(`🏗️ Switching to ECR-only mode`);
      return false;
    }
    
    if (hasImages === 'true' || hasImages === true) {
      console.log(`✅ Images explicitly confirmed to exist in ${repositoryName}`);
      return true;
    }
    
    // hasImagesが未設定の場合、repositoryExistsから推測
    if (repositoryExists === 'true' || repositoryExists === true) {
      console.log(`🤔 Image existence not explicitly confirmed, but repository exists`);
      console.log(`✅ Assuming images are available (repository exists)`);
      console.log(`ℹ️ Use --context hasImages=false to force ECR-only mode`);
      return true; // 既存リポジトリがある場合はイメージありと推測
    }
    
    // 新規リポジトリの場合
    console.log(`🏗️ New repository detected, defaulting to ECR-only mode`);
    console.log(`ℹ️ Use --context hasImages=true after pushing images`);
    return false;
  }

  private getVpc(environment: string): ec2.IVpc {
    // NetworkStackで作成されたVPCを取得
    return ec2.Vpc.fromLookup(this, 'ImportedVpc', {
      tags: createVpcLookupTags(this.projectName, environment),
    });
  }

  private buildCorsEnvironmentConfig(environment: string, domainName?: string) {
    const rootDomain = domainName ? extractRootDomain(domainName) : undefined;
    return getCorsEnvironmentConfig(environment, rootDomain);
  }

  private setupSSLAndDomain(domainName: string): void {
    // ドメインからルートドメインを抽出
    const domainParts = domainName.split('.');
    const rootDomain = domainParts.slice(-2).join('.');
    
    // Route53ホストゾーンを検索（fromLookupを使用）
    this.hostedZone = route53.HostedZone.fromLookup(this, 'SSLHostedZone', {
      domainName: rootDomain,
    });

    // SSL証明書を作成（ホストゾーンを指定してDNS検証）
    const sslCertificate = new certificatemanager.Certificate(this, 'BackendCertificate', {
      domainName: domainName,
      validation: certificatemanager.CertificateValidation.fromDns(this.hostedZone),
    });

    this.certificateArn = sslCertificate.certificateArn;

    console.log(`✅ Domain: ${domainName}`);
    console.log(`✅ Root domain: ${rootDomain}`);
    console.log(`✅ Certificate created for: ${domainName}`);
  }

  private getDatabaseConfig(environment: string, databaseStackName?: string): {
    environmentVariables?: Record<string, string>;
    secrets?: Record<string, ecs.Secret>;
    clusterArn?: string;
  } {
    const dbStackName = databaseStackName || `${this.projectName}-${environment}-DatabaseStack`;
    
    // Context でDatabase設定をスキップするオプション
    const skipDatabase = this.node.tryGetContext('skipDatabase') === 'true';
    if (skipDatabase) {
      console.log(`⏭️ Skipping database configuration (skipDatabase=true)`);
      return {};
    }
    
    try {
      // StackOutputResolverを使用してDatabase情報を取得
      const outputResolver = new StackOutputResolver(this, dbStackName, this.region, this.account);
      
      // 各Output値をOutputKeyで取得
      const clusterEndpoint = outputResolver.getOutputValue('ClusterEndpoint');
      const clusterPort = outputResolver.getOutputValue('ClusterPort');
      const databaseName = outputResolver.getOutputValue('DatabaseName');
      const secretArn = outputResolver.getOutputValue('SecretArn');
      const clusterArn = outputResolver.getOutputValue('ClusterArn');
      
      const databaseSecret = secretsmanager.Secret.fromSecretCompleteArn(
        this, 
        'DatabaseSecret',
        secretArn
      );
      
      console.log(`✅ Database configuration retrieved from stack outputs via SDK: ${dbStackName}`);
      
      return {
        environmentVariables: {
          POSTGRES_HOST: clusterEndpoint,
          POSTGRES_PORT: clusterPort,
          POSTGRES_DB: databaseName,
        },
        secrets: {
          POSTGRES_USER: ecs.Secret.fromSecretsManager(databaseSecret, 'username'),
          POSTGRES_PASSWORD: ecs.Secret.fromSecretsManager(databaseSecret, 'password'),
        },
        clusterArn: clusterArn,
      };
    } catch (error) {
      console.warn(`⚠️ Could not retrieve database configuration from stack outputs:`, error.message);
      console.log(`ℹ️ Backend will be deployed without database configuration`);
      console.log(`ℹ️ Make sure database stack ${dbStackName} is deployed first`);
      
      return {};
    }
  }

  /**
   * RDS Data API 用のIAM権限を追加
   */
  private updateRdsDataApiPermissions(taskRole: iam.Role, executionRole: iam.Role, clusterArns: string[]): void {
    const rdsDataApiActions = [
      'rds-data:ExecuteStatement',
      'rds-data:BatchExecuteStatement',
      'rds-data:BeginTransaction',
      'rds-data:CommitTransaction',
      'rds-data:RollbackTransaction'
    ];

    // Task role に RDS Data API 権限を追加
    taskRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: rdsDataApiActions,
      resources: clusterArns,
    }));

    // Execution role に RDS Data API 権限を追加
    executionRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: rdsDataApiActions,
      resources: clusterArns,
    }));

    console.log(`✅ Added RDS Data API permissions for clusters: ${clusterArns.join(', ')}`);
  }

} 