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
import { Construct } from 'constructs';
import { STACK_TYPES, createEcrRepositoryName, createEcsClusterName, createEcsServiceName, createEcsTaskDefinitionName, createLogGroupName, createVpcLookupTags } from './config/constants';

export interface BackendStackProps extends cdk.StackProps {
  environment?: string;
  domainName?: string;
  imageTag?: string;
  containerPort?: number;
  cpu?: number;
  memory?: number;
  desiredCount?: number;
  projectName: string;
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

    // コストレベルをコンテキストから取得（デフォルトはstandard）
    const costLevel = this.node.tryGetContext('costLevel') as 'minimal' | 'standard' | 'high-availability' || 'standard';
    console.log(`Using cost level: ${costLevel}`);

    // ECRリポジトリ名を環境に基づいて生成
    const ecrRepositoryName = createEcrRepositoryName(this.projectName, environment);

    // ECRリポジトリを作成または取得
    const { repository, isNewRepository } = this.createOrGetRepository(ecrRepositoryName);
    this.ecrRepository = repository;

    // イメージの存在確認（リポジトリが新規作成の場合はイメージなし）
    const hasImages = isNewRepository ? false : this.checkRepositoryImages(ecrRepositoryName);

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

      // ECRのみの場合はここで終了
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

    // タスク定義を作成
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'BackendTaskDefinition', {
      family: createEcsTaskDefinitionName(this.projectName, environment),
      cpu: cpu,
      memoryLimitMiB: memory,
    });

    // コンテナを追加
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
      },
      healthCheck: {
        command: ['CMD-SHELL', `curl -f http://localhost:${containerPort}/health || exit 1`],
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        retries: 1, // より寛容に設定
        startPeriod: cdk.Duration.seconds(120), // 起動時間を長く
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
        path: '/health',
        protocol: elbv2.Protocol.HTTP,
        port: containerPort.toString(),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 5,
        timeout: cdk.Duration.seconds(30),
        interval: cdk.Duration.seconds(60),
        healthyHttpCodes: '200',
      },
    });

    // ECS Fargateサービスを作成
    this.service = new ecs.FargateService(this, 'BackendService', {
      cluster: this.cluster,
      taskDefinition: taskDefinition,
      serviceName: createEcsServiceName(this.projectName, environment),
      desiredCount: desiredCount,
      assignPublicIp: costLevel === 'minimal', // minimalの場合はパブリックIP割り当て
      vpcSubnets: {
        subnetType: costLevel === 'minimal' 
          ? ec2.SubnetType.PUBLIC 
          : ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      enableExecuteCommand: true,
      minHealthyPercent: 0,
      maxHealthyPercent: 100,
      circuitBreaker: { rollback: false },
      healthCheckGracePeriod: cdk.Duration.seconds(120),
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

    if (props.domainName) {
      new cdk.CfnOutput(this, 'BackendUrl', {
        value: `https://${props.domainName}`,
        description: 'Backend API URL',
      });
    }
  }

  private createOrGetRepository(repositoryName: string): { repository: ecr.IRepository; isNewRepository: boolean } {
    // 環境変数やコンテキストから既存リポジトリの存在状況を判定
    // GitHub Actionsで事前にチェックした結果を使用
    const repositoryExists = this.node.tryGetContext('repositoryExists');
    const forceRecreate = this.node.tryGetContext('forceRecreateRepository');
    
    // デバッグ情報を出力
    console.log(`🔍 Repository existence check: repositoryExists=${repositoryExists}`);
    console.log(`🔍 Force recreate flag: forceRecreate=${forceRecreate}`);
    
    if (repositoryExists === 'true') {
      // 既存リポジトリの妥当性をチェック
      const isValidRepository = this.validateExistingRepository(repositoryName);
      
      if (!isValidRepository || forceRecreate === 'true') {
        console.log(`⚠️ Invalid or incompatible repository detected: ${repositoryName}`);
        console.log(`🗑️ Will recreate repository with correct template settings`);
        
        // 古いリポジトリを削除して新規作成
        return this.recreateRepository(repositoryName);
      }
      
      // 有効なリポジトリの場合、既存のリポジトリを使用
      const existingRepository = ecr.Repository.fromRepositoryName(this, 'ExistingRepository', repositoryName);
      console.log(`✅ Using validated existing repository: ${repositoryName}`);
      
      // 既存リポジトリを使用する場合、イメージの存在も確認
      const hasImages = this.node.tryGetContext('hasImages');
      if (hasImages !== 'true') {
        console.log(`⚠️ WARNING: Using existing repository but image existence not confirmed`);
        console.log(`ℹ️ This may cause ECS deployment failures`);
      }
      
      return { repository: existingRepository, isNewRepository: false };
    } else {
      // 新規作成
      return this.createNewRepository(repositoryName);
    }
  }

  private validateExistingRepository(repositoryName: string): boolean {
    // GitHub Actionsでのプリチェック結果を使用
    const repositoryValidation = this.node.tryGetContext('repositoryValidation');
    
    console.log(`🔍 Repository validation result: ${repositoryValidation}`);
    
    if (repositoryValidation === 'invalid') {
      console.log(`❌ Repository ${repositoryName} was created by different template or has incompatible settings`);
      return false;
    }
    
    if (repositoryValidation === 'valid') {
      console.log(`✅ Repository ${repositoryName} is compatible with this template`);
      return true;
    }
    
    // 不明な場合は慎重に無効として扱う
    console.log(`⚠️ Repository validation status unknown, treating as invalid for safety`);
    return false;
  }

  private recreateRepository(repositoryName: string): { repository: ecr.IRepository; isNewRepository: boolean } {
    console.log(`🔄 Recreating repository: ${repositoryName}`);
    console.log(`ℹ️ Note: Old repository should be deleted via GitHub Actions pre-process`);
    
    // 新しいリポジトリを作成（古いものは事前に削除済み想定）
    return this.createNewRepository(repositoryName);
  }

  private createNewRepository(repositoryName: string): { repository: ecr.IRepository; isNewRepository: boolean } {
    const newRepository = new ecr.Repository(this, 'BackendRepository', {
      repositoryName: repositoryName,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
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
    
    console.log(`🔍 Image existence check: hasImages=${hasImages}, repositoryExists=${repositoryExists}`);
    
    if (hasImages === 'false') {
      console.log(`❌ No images found in repository ${repositoryName}`);
      console.log(`🏗️ Switching to ECR-only mode`);
      return false;
    }
    
    if (hasImages === 'true') {
      console.log(`✅ Images explicitly confirmed to exist in ${repositoryName}`);
      return true;
    }
    
    // hasImagesが未設定の場合、repositoryExistsから推測
    if (repositoryExists === 'true') {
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
} 