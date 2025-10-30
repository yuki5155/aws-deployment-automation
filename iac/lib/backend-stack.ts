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

// StackOutputResolver custom resource removed - using standard CDK import/export instead
import { STACK_TYPES, createEcrRepositoryName, createEcsClusterName, createEcsTaskDefinitionName, createLogGroupName, createVpcLookupTags } from './config/constants';
import { getCorsEnvironmentConfig } from './utils/cors-utils';
import { extractRootDomain } from './utils/domain-utils';
import { EcsClusterService } from './constructs/ecs/ecs-cluster-service';
import { EcsClusterAdapter } from './adapters/backend-stack/ecs-cluster-adapter';
import { EcrRepositoryDomain } from './domains/ecs/ecr-repository-domain';
import { EcrRepositoryService } from './constructs/ecs/ecr-repository-service';
import { IamRoleDomain } from './domains/iam/iam-role-domain';
import { IamPolicyStatementDomain } from './domains/iam/iam-policy-statement-domain';
import { IamRoleService } from './constructs/iam/iam-role-service';
import { TASK_ROLE_CONFIG, EXECUTION_ROLE_CONFIG, SECRETS_MANAGER_POLICY, EXECUTION_ROLE_SECRETS_POLICY, RDS_DATA_API_POLICY } from './config/iam/iam-default-list';
import { EcrRepositoryAdapter } from './adapters/backend-stack/ecs-repository-adapter';
import { AppTaskDefinitionAdapter } from './adapters/backend-stack/app-task-definition-adapter';
import { MigrationTaskDefinitionAdapter } from './adapters/backend-stack/migration-task-definition-adapter';
import { EcsFargateTaskDefinitionService } from './constructs/ecs/ecs-fargate-task-definition-service';
import { RdsRequests } from './requests/rds-requests';
import { RdsDatabaseConfigAdapter } from './adapters/backend-stack/rds-database-config-adapter';
import { EcsFargateServiceAdapter } from './adapters/backend-stack/ecs-fargate-service-adapter';
import { ContainerConfigRequests } from './requests/container-config-requests';
import { ContainerConfigAdapter } from './adapters/backend-stack/container-config-adapter';

export interface BackendStackProps extends cdk.StackProps {
  environment?: string;
  domainName?: string;
  imageTag?: string;
  containerPort?: number;
  cpu?: number;
  memory?: number;
  desiredCount?: number;
  projectName: string;
  // Information from Database Stack (optional)
  databaseStackName?: string;
  isDatabaseStackDeployed: boolean;
  rdsRequests?: RdsRequests;
  // Custom container configuration (optional)
  containerConfigRequests?: ContainerConfigRequests;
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
    // Initialize ECS domain
    const ecsDomain = EcsClusterAdapter.build(props).toDomain();
    const imageTag = props.imageTag || 'latest';
    const containerPort = props.containerPort || 8000;

    const isDatabaseStackDeployed = props.isDatabaseStackDeployed;
    this.projectName = props.projectName;

    const ecrRepositoryDomain = EcrRepositoryAdapter.build(props).toDomain();
    const ecrRepositoryService = EcrRepositoryService.build(this, 'BackendRepository', ecrRepositoryDomain);
    this.ecrRepository = ecrRepositoryService.repository;

    // Check for image existence (no images if repository is newly created)
    // Full deployment even for new repository if force recreate or images explicitly specified
    const hasImages = this.hasImages(ecrRepositoryDomain.getRepositoryName());

    // SSL/TLS setup when domain name exists
    if (props.domainName) {
      this.setupSSLAndDomain(props.domainName);
    } else {
      console.log(`❌ No domain name provided. Deploying without SSL.`);
    }

    // Get existing VPC (expected to be created by NetworkStack)
    const vpc = this.getVpc(environment);

    // Initialize ECS Fargate Service domain (via adapter)
    const fargateServiceDomain = EcsFargateServiceAdapter.build(props, vpc, STACK_TYPES.BACKEND.toLowerCase()).toDomain();
    console.log(`ECS desired count: ${fargateServiceDomain.desiredCount}`);

    // Create security group for ECS tasks
    const ecsTaskSecurityGroup = new ec2.SecurityGroup(this, 'EcsTaskSecurityGroup', {
      vpc: vpc,
      description: 'Security group for ECS tasks',
      allowAllOutbound: true, // For access to Secrets Manager, ECR, CloudWatch Logs
    });

    // Allow ALB access to ECS tasks
    ecsTaskSecurityGroup.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(containerPort),
      'Allow ALB access to ECS tasks'
    );

    // Create ECS cluster (using new service)
    const clusterService = EcsClusterService.build(this, 'BackendCluster', ecsDomain, vpc);
    this.cluster = clusterService.cluster;

    // Create CloudWatch log group
    const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: createLogGroupName(this.projectName, environment),
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Create task role using IAM service
    const taskRoleDomain = new IamRoleDomain(
      TASK_ROLE_CONFIG.assumedBy,
      TASK_ROLE_CONFIG.description,
      TASK_ROLE_CONFIG.managedPolicies
    );

    const taskRolePolicyStatements = [
      new IamPolicyStatementDomain(
        'Allow',
        SECRETS_MANAGER_POLICY.actions,
        SECRETS_MANAGER_POLICY.resourcePatterns(this.region, this.account, this.projectName, environment)
      ),
      new IamPolicyStatementDomain(
        'Allow',
        RDS_DATA_API_POLICY.actions,
        ['*']
      ),
    ];

    const taskRoleService = IamRoleService.build(
      this,
      'BackendTaskRole',
      taskRoleDomain,
      taskRolePolicyStatements
    );
    const taskRole = taskRoleService.role;

    // Create execution role using IAM service
    const executionRoleDomain = new IamRoleDomain(
      EXECUTION_ROLE_CONFIG.assumedBy,
      EXECUTION_ROLE_CONFIG.description,
      EXECUTION_ROLE_CONFIG.managedPolicies
    );

    const executionRolePolicyStatements = [
      new IamPolicyStatementDomain(
        'Allow',
        EXECUTION_ROLE_SECRETS_POLICY.actions,
        EXECUTION_ROLE_SECRETS_POLICY.resourcePatterns(this.region, this.account)
      ),
      new IamPolicyStatementDomain(
        'Allow',
        RDS_DATA_API_POLICY.actions,
        ['*']
      ),
    ];

    const executionRoleService = IamRoleService.build(
      this,
      'BackendExecutionRole',
      executionRoleDomain,
      executionRolePolicyStatements
    );
    const executionRole = executionRoleService.role;

    if (!hasImages) {
      return;
    }

    // props to domain
    const taskDefinitionDomain = AppTaskDefinitionAdapter.build(props, taskRole, executionRole).toDomain();
    const taskDefinitionService = EcsFargateTaskDefinitionService.build(this, 'BackendTaskDefinition', taskDefinitionDomain);
    const taskDefinition = taskDefinitionService.taskDefinition;
    // Create task definition for application

    // Create task definition for migration
    const migrationTaskDefinitionDomain = MigrationTaskDefinitionAdapter.build(props, taskRole, executionRole).toDomain();
    const migrationTaskDefinitionService = EcsFargateTaskDefinitionService.build(this, 'MigrationTaskDefinition', migrationTaskDefinitionDomain);
    const migrationTaskDefinition = migrationTaskDefinitionService.taskDefinition;

    // Get database information (if database stack is deployed)
    const databaseConfig = RdsDatabaseConfigAdapter.build(this, props, environment, this.projectName).toDomain();

    // Build container configuration (merges default and custom configurations)
    const containerConfigAdapter = ContainerConfigAdapter.build(
      this,
      props,
      environment,
      containerPort,
      databaseConfig,
      props.domainName
    );
    const containerConfig = containerConfigAdapter.toDomain();

    // Add migration-specific container (only when database exists)
    let migrationContainer;
    if (isDatabaseStackDeployed) {
      migrationContainer = migrationTaskDefinition.addContainer('migration-container', {
        image: ecs.ContainerImage.fromEcrRepository(this.ecrRepository, imageTag),
        containerName: 'migration-runner',
        logging: ecs.LogDrivers.awsLogs({
          streamPrefix: 'migration',
          logGroup: logGroup,
        }),
        environment: {
          ENV: environment,
          // Database connection information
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

    // Add application container
    const container = taskDefinition.addContainer('backend-container', {
      image: ecs.ContainerImage.fromEcrRepository(this.ecrRepository, imageTag),
      containerName: 'fastapi-backend',
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'backend',
        logGroup: logGroup,
      }),
      // Use merged environment variables from container config
      environment: containerConfig.getEnvironmentVariables(),
      // Use merged secrets from container config
      secrets: containerConfig.getSecrets(),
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

    // Create Application Load Balancer
    this.loadBalancer = new elbv2.ApplicationLoadBalancer(this, 'BackendLoadBalancer', {
      vpc: vpc,
      internetFacing: true,
      loadBalancerName: `${this.projectName}-${environment}-backend-alb`,
    });

    // Create target group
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

    console.log(`🔧 ECS service network configuration: ${fargateServiceDomain.getSubnetConfigDescription()}`);

    // Create ECS Fargate service (domain-based)
    this.service = new ecs.FargateService(this, 'BackendService', {
      cluster: this.cluster,
      taskDefinition: taskDefinition,
      serviceName: fargateServiceDomain.getServiceName(),
      desiredCount: fargateServiceDomain.desiredCount,
      assignPublicIp: fargateServiceDomain.assignPublicIp,
      vpcSubnets: {
        subnetType: fargateServiceDomain.subnetType,
      },
      securityGroups: [ecsTaskSecurityGroup],
      enableExecuteCommand: fargateServiceDomain.enableExecuteCommand,
      minHealthyPercent: fargateServiceDomain.minHealthyPercent,
      maxHealthyPercent: fargateServiceDomain.maxHealthyPercent,
      circuitBreaker: { 
        enable: fargateServiceDomain.circuitBreakerEnabled,
        rollback: fargateServiceDomain.circuitBreakerRollback 
      },
      healthCheckGracePeriod: fargateServiceDomain.healthCheckGracePeriod,
    });

    // Associate service with target group
    this.service.attachToApplicationTargetGroup(targetGroup);

    // Configure listeners
    if (this.certificateArn && props.domainName) {
      // HTTPS listener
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

      // HTTP to HTTPS redirect
      this.loadBalancer.addListener('HttpListener', {
        port: 80,
        protocol: elbv2.ApplicationProtocol.HTTP,
        defaultAction: elbv2.ListenerAction.redirect({
          protocol: 'HTTPS',
          port: '443',
          permanent: true,
        }),
      });

      // Create Route53 record
      if (this.hostedZone) {
        const hostedZone = this.hostedZone;
        new route53.ARecord(this, 'BackendAliasRecord', {
          zone: hostedZone,
          recordName: props.domainName.split('.')[0], // Get subdomain part
          target: route53.RecordTarget.fromAlias(new route53targets.LoadBalancerTarget(this.loadBalancer)),
        });
      }
    } else {
      // HTTP listener only
      this.loadBalancer.addListener('HttpListener', {
        port: 80,
        protocol: elbv2.ApplicationProtocol.HTTP,
        defaultTargetGroups: [targetGroup],
      });
    }

    // Outputs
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
      description: isDatabaseStackDeployed ? 'Migration Task Definition ARN (Database mode)' : 'Migration Task Definition ARN (No-database mode)',
      exportName: `${this.stackName}-MigrationTaskDefinition`,
    });

    new cdk.CfnOutput(this, 'DatabaseMode', {
      value: isDatabaseStackDeployed ? 'ENABLED' : 'DISABLED',
      description: 'Database configuration status',
      exportName: `${this.stackName}-DatabaseMode`,
    });

    new cdk.CfnOutput(this, 'EcsTaskSecurityGroupId', {
      value: ecsTaskSecurityGroup.securityGroupId,
      description: 'Security Group ID for ECS tasks (includes Secrets Manager access)',
      exportName: `${this.stackName}-EcsTaskSecurityGroupId`,
    });

    if (props.domainName) {
      new cdk.CfnOutput(this, 'BackendUrl', {
        value: `https://${props.domainName}`,
        description: 'Backend API URL',
      });
    }
  }

  private isForceRecreate(): boolean {
    const forceRecreate = this.node.tryGetContext('forceRecreate');
    return forceRecreate === 'true' || forceRecreate === true;
  }

  private hasImages(repositoryName: string): boolean {
    // Explicitly check for image existence from Context
    const hasImages = this.node.tryGetContext('hasImages');
    
    if (hasImages === 'false' || hasImages === false) {
      console.log(`❌ No images found in repository ${repositoryName}`);
      console.log(`🏗️ Switching to ECR-only mode`);
      return false;
    }
    
    if (hasImages === 'true' || hasImages === true) {
      console.log(`✅ Images explicitly confirmed to exist in ${repositoryName}`);
      return true;
    }
    
    // For new repository
    console.log(`🏗️ New repository detected, defaulting to ECR-only mode`);
    console.log(`ℹ️ Use --context hasImages=true after pushing images`);
    return false;
  }

  private getVpc(environment: string): ec2.IVpc {
    // Get VPC created by NetworkStack
    return ec2.Vpc.fromLookup(this, 'ImportedVpc', {
      tags: createVpcLookupTags(this.projectName, environment),
    });
  }

  private setupSSLAndDomain(domainName: string): void {
    // Extract root domain from domain
    const domainParts = domainName.split('.');
    const rootDomain = domainParts.slice(-2).join('.');
    
    // Search for Route53 hosted zone (using fromLookup)
    this.hostedZone = route53.HostedZone.fromLookup(this, 'SSLHostedZone', {
      domainName: rootDomain,
    });

    // Create SSL certificate (DNS validation with specified hosted zone)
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