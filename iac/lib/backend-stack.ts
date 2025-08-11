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
import * as cr from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';

export interface BackendStackProps extends cdk.StackProps {
  environment?: string;
  domainName?: string;
  imageTag?: string;
  containerPort?: number;
  cpu?: number;
  memory?: number;
  desiredCount?: number;
}

export class BackendStack extends cdk.Stack {
  public readonly ecrRepository: ecr.IRepository;
  public readonly cluster?: ecs.Cluster;
  public readonly service?: ecs.FargateService;
  public readonly loadBalancer?: elbv2.ApplicationLoadBalancer;
  private certificateArn?: string;
  private hostedZoneId?: string;

  constructor(scope: Construct, id: string, props: BackendStackProps) {
    super(scope, id, props);

    const environment = props.environment || 'dev';
    const imageTag = props.imageTag || 'latest';
    const containerPort = props.containerPort || 8000;
    const cpu = props.cpu || 256;
    const memory = props.memory || 512;
    const desiredCount = props.desiredCount || 1;

    // コストレベルをコンテキストから取得（デフォルトはstandard）
    const costLevel = this.node.tryGetContext('costLevel') as 'minimal' | 'standard' | 'high-availability' || 'standard';
    console.log(`Using cost level: ${costLevel}`);

    // ECRリポジトリ名を環境に基づいて生成
    const ecrRepositoryName = `${environment}-fastapi-backend`;

    // ECRリポジトリを作成または取得
    this.ecrRepository = this.createOrGetRepository(ecrRepositoryName);

    // イメージの存在確認（リポジトリが新規作成の場合はイメージなし）
    const hasImages = this.checkRepositoryImages(ecrRepositoryName);

    // イメージがない場合の処理
    if (!hasImages) {
      new cdk.CfnOutput(this, 'RepositoryUri', {
        value: this.ecrRepository.repositoryUri,
        description: 'ECR Repository URI - Push your Docker image here',
      });

      new cdk.CfnOutput(this, 'DeploymentMode', {
        value: 'ECR-ONLY',
        description: 'Only ECR repository created. Push images and redeploy to create ECS resources.',
      });

      new cdk.CfnOutput(this, 'NextSteps', {
        value: 'docker build -f dockers/Dockerfile.prod -t ' + ecrRepositoryName + ' . && docker tag ' + ecrRepositoryName + ':latest ' + this.ecrRepository.repositoryUri + ':latest && docker push ' + this.ecrRepository.repositoryUri + ':latest',
        description: 'Commands to build and push your image',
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
      clusterName: `${environment}-BackendCluster`,
      vpc: vpc,
      enableFargateCapacityProviders: true,
    });

    // CloudWatchログループを作成
    const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: `/ecs/${environment}-fastapi-backend`,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // タスク定義を作成
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'BackendTaskDefinition', {
      family: `${environment}-BackendTaskDefinition`,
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
        retries: 3,
        startPeriod: cdk.Duration.seconds(60),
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
      loadBalancerName: `${environment}-backend-alb`,
    });

    // ターゲットグループを作成
    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'BackendTargetGroup', {
      port: containerPort,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      vpc: vpc,
      targetGroupName: `${environment}-backend-tg`,
      healthCheck: {
        enabled: true,
        path: '/health',
        protocol: elbv2.Protocol.HTTP,
        port: containerPort.toString(),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 5,
        timeout: cdk.Duration.seconds(10),
        interval: cdk.Duration.seconds(30),
      },
    });

    // ECS Fargateサービスを作成
    this.service = new ecs.FargateService(this, 'BackendService', {
      cluster: this.cluster,
      taskDefinition: taskDefinition,
      serviceName: `${environment}-BackendService`,
      desiredCount: desiredCount,
      assignPublicIp: costLevel === 'minimal', // minimalの場合はパブリックIP割り当て
      vpcSubnets: {
        subnetType: costLevel === 'minimal' 
          ? ec2.SubnetType.PUBLIC 
          : ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      enableExecuteCommand: true,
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
      if (this.hostedZoneId) {
        const hostedZone = route53.HostedZone.fromHostedZoneId(this, 'HostedZone', this.hostedZoneId);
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

  private createOrGetRepository(repositoryName: string): ecr.IRepository {
    try {
      // 既存のリポジトリを検索
      return ecr.Repository.fromRepositoryName(this, 'ExistingRepository', repositoryName);
    } catch {
      // 存在しない場合は新規作成
      return new ecr.Repository(this, 'BackendRepository', {
        repositoryName: repositoryName,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
        imageScanOnPush: true,
        lifecycleRules: [
          {
            description: 'Keep last 10 images',
            maxImageCount: 10,
          },
        ],
      });
    }
  }

  private checkRepositoryImages(repositoryName: string): boolean {
    // 実際の実装では AWS SDK を使用してイメージ存在確認
    // ここでは簡略化のため、常にtrueを返す（後でworkflowで制御）
    return true;
  }

  private getVpc(environment: string): ec2.IVpc {
    // NetworkStackで作成されたVPCを取得
    return ec2.Vpc.fromLookup(this, 'ImportedVpc', {
      tags: {
        Environment: environment,
        StackType: 'Network',
      },
    });
  }

  private setupSSLAndDomain(domainName: string): void {
    // ドメインからルートドメインを抽出
    const domainParts = domainName.split('.');
    const rootDomain = domainParts.slice(-2).join('.');
    
    // Route53ホストゾーンを動的に検索
    const hostedZoneLookup = new cr.AwsCustomResource(this, 'HostedZoneLookup', {
      onCreate: {
        service: 'Route53',
        action: 'listHostedZonesByName',
        parameters: {
          DNSName: rootDomain
        },
        physicalResourceId: cr.PhysicalResourceId.of('HostedZoneLookup')
      },
      policy: cr.AwsCustomResourcePolicy.fromSdkCalls({
        resources: cr.AwsCustomResourcePolicy.ANY_RESOURCE
      })
    });

    // SSL証明書を作成
    const sslCertificate = new certificatemanager.Certificate(this, 'BackendCertificate', {
      domainName: domainName,
      validation: certificatemanager.CertificateValidation.fromDns(),
    });

    this.certificateArn = sslCertificate.certificateArn;
    this.hostedZoneId = hostedZoneLookup.getResponseField('HostedZones.0.Id');

    console.log(`✅ Domain: ${domainName}`);
    console.log(`✅ Root domain: ${rootDomain}`);
    console.log(`✅ Certificate created for: ${domainName}`);
  }
} 