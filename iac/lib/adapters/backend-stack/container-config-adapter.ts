import * as ecs from 'aws-cdk-lib/aws-ecs';
import { BackendStackProps } from '../../backend-stack';
import { ContainerConfigRequests } from '../../requests/container-config-requests';
import { IContainerConfigDomain, ContainerConfigDomain } from '../../domains/ecs/container-config-domain';
import { IRdsDatabaseConfigDomain } from '../../domains/rds/rds-database-config-domain';
import { getCorsEnvironmentConfig } from '../../utils/cors-utils';
import { extractRootDomain } from '../../utils/domain-utils';

/**
 * Adapter props for container configuration
 */
export interface IContainerConfigAdapterProps {
  readonly backendStackProps: BackendStackProps;
  readonly environment: string;
  readonly containerPort: number;
  readonly databaseConfig: IRdsDatabaseConfigDomain;
  readonly domainName?: string;
}

/**
 * Adapter interface for container configuration
 */
export interface IContainerConfigAdapter {
  readonly environment: string;
  readonly containerPort: number;
  readonly databaseConfig: IRdsDatabaseConfigDomain;
  readonly domainName?: string;
  readonly containerConfigRequests?: ContainerConfigRequests;
  toDomain(): IContainerConfigDomain;
  buildDefaultEnvironmentVariables(): Record<string, string>;
  buildDefaultSecrets(): Record<string, ecs.Secret>;
}

/**
 * Container Configuration Adapter
 * Converts BackendStackProps to ContainerConfigDomain
 * Integrates custom configurations from users with default configurations
 */
export class ContainerConfigAdapter implements IContainerConfigAdapter {
  public readonly environment: string;
  public readonly containerPort: number;
  public readonly databaseConfig: IRdsDatabaseConfigDomain;
  public readonly domainName?: string;
  public readonly containerConfigRequests?: ContainerConfigRequests;

  constructor(props: IContainerConfigAdapterProps) {
    this.environment = props.environment;
    this.containerPort = props.containerPort;
    this.databaseConfig = props.databaseConfig;
    this.domainName = props.domainName;
    this.containerConfigRequests = props.backendStackProps.containerConfigRequests;
  }

  /**
   * Build default environment variables for the container
   * These are the standard environment variables that the backend needs
   */
  public buildDefaultEnvironmentVariables(): Record<string, string> {
    const rootDomain = this.domainName ? extractRootDomain(this.domainName) : undefined;
    const corsConfig = getCorsEnvironmentConfig(this.environment, rootDomain);

    return {
      ENV: this.environment,
      PORT: this.containerPort.toString(),
      SKIP_MIGRATIONS: 'true', // Skip migrations in app container
      DEPLOYMENT_TIMESTAMP: new Date().toISOString(), // Track deployment time
      // CORS configuration (domain-based)
      ...corsConfig,
      // Database connection information (if available)
      ...(this.databaseConfig.environmentVariables || {}),
    };
  }

  /**
   * Build default secrets for the container
   * These include database credentials and other sensitive information
   */
  public buildDefaultSecrets(): Record<string, ecs.Secret> {
    return {
      ...(this.databaseConfig.secrets || {}),
    };
  }

  /**
   * Convert to domain
   * Merges default configuration with custom configuration
   */
  public toDomain(): IContainerConfigDomain {
    const defaultEnvironmentVariables = this.buildDefaultEnvironmentVariables();
    const defaultSecrets = this.buildDefaultSecrets();

    // If no custom configuration is provided, return default configuration
    if (!this.containerConfigRequests || !this.containerConfigRequests.hasCustomConfiguration()) {
      return ContainerConfigDomain.build(
        defaultEnvironmentVariables,
        defaultSecrets,
        false
      );
    }

    // Merge custom configuration with default configuration
    return ContainerConfigDomain.buildWithCustomConfig(
      defaultEnvironmentVariables,
      defaultSecrets,
      this.containerConfigRequests.customEnvironmentVariables,
      this.containerConfigRequests.customSecrets,
      this.containerConfigRequests.overrideDefaults
    );
  }

  /**
   * Static factory method to build the adapter
   */
  static build(
    backendStackProps: BackendStackProps,
    environment: string,
    containerPort: number,
    databaseConfig: IRdsDatabaseConfigDomain,
    domainName?: string
  ): IContainerConfigAdapter {
    return new ContainerConfigAdapter({
      backendStackProps,
      environment,
      containerPort,
      databaseConfig,
      domainName,
    });
  }
}

