import * as cdk from 'aws-cdk-lib';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { BackendStackProps } from '../../backend-stack';
import { RdsRequests } from '../../requests/rds-requests';
import { IRdsDatabaseConfigDomain, RdsDatabaseConfigDomain } from '../../domains/rds/rds-database-config-domain';

export interface IRdsDatabaseConfigAdapterProps {
  readonly scope: Construct;
  readonly backendStackProps: BackendStackProps;
  readonly environment: string;
  readonly projectName: string;
}

export interface IRdsDatabaseConfigAdapter {
  readonly scope: Construct;
  readonly environment: string;
  readonly projectName: string;
  readonly databaseStackName: string;
  readonly isDatabaseStackDeployed: boolean;
  readonly rdsRequests?: RdsRequests;
  toDomain(): IRdsDatabaseConfigDomain;
}

export class RdsDatabaseConfigAdapter implements IRdsDatabaseConfigAdapter {
  public readonly scope: Construct;
  public readonly environment: string;
  public readonly projectName: string;
  public readonly databaseStackName: string;
  public readonly isDatabaseStackDeployed: boolean;
  public readonly rdsRequests?: RdsRequests;

  constructor(props: IRdsDatabaseConfigAdapterProps) {
    this.scope = props.scope;
    this.environment = props.environment;
    this.projectName = props.projectName;
    this.databaseStackName = props.backendStackProps.databaseStackName;
    this.isDatabaseStackDeployed = props.backendStackProps.isDatabaseStackDeployed;
    this.rdsRequests = props.backendStackProps.rdsRequests;
  }

  public toDomain(): IRdsDatabaseConfigDomain {
    if (!this.isDatabaseStackDeployed) {
      console.log(`⏭️ Skipping database configuration (skipDatabase=true)`);
      return RdsDatabaseConfigDomain.buildEmpty();
    }

    // Validate that we have the RDS Requests
    if (!this.rdsRequests || !this.rdsRequests.secretArn) {
      console.log(`⏭️ Skipping database configuration - RDS configuration not available`);
      return RdsDatabaseConfigDomain.buildEmpty();
    }

    // For normal deployments, import database stack exports
    console.log(`🔍 Importing database configuration from: ${this.databaseStackName}`);

    // CDKの標準的なimport機能を使用してDatabase情報を取得
    const clusterEndpoint = this.rdsRequests.clusterEndpoint;
    const clusterPort = this.rdsRequests.clusterPort;
    const databaseName = this.rdsRequests.databaseName;
    const secretArn = this.rdsRequests.secretArn;
    const clusterArn = this.rdsRequests.clusterArn;

    const databaseSecret = secretsmanager.Secret.fromSecretCompleteArn(
      this.scope,
      'DatabaseSecret',
      secretArn
    );

    console.log(`✅ Database configuration retrieved from stack exports: ${this.databaseStackName}`);

    return RdsDatabaseConfigDomain.build(
      {
        POSTGRES_HOST: clusterEndpoint,
        POSTGRES_PORT: clusterPort,
        POSTGRES_DB: databaseName,
      },
      {
        POSTGRES_USER: ecs.Secret.fromSecretsManager(databaseSecret, 'username'),
        POSTGRES_PASSWORD: ecs.Secret.fromSecretsManager(databaseSecret, 'password'),
      },
      clusterArn,
      this.rdsRequests
    );
  }

  static build(
    scope: Construct,
    backendStackProps: BackendStackProps,
    environment: string,
    projectName: string
  ): IRdsDatabaseConfigAdapter {
    return new RdsDatabaseConfigAdapter({
      scope,
      backendStackProps,
      environment,
      projectName,
    });
  }
}

