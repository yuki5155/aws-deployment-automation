import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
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
  readonly scope: Construct;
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
  readonly scope: Construct;
  readonly environment: string;
  readonly containerPort: number;
  readonly databaseConfig: IRdsDatabaseConfigDomain;
  readonly domainName?: string;
  readonly containerConfigRequests?: ContainerConfigRequests;
  toDomain(): IContainerConfigDomain;
  buildDefaultEnvironmentVariables(): Record<string, string>;
  buildDefaultSecrets(): Record<string, ecs.Secret>;
  loadCustomSecrets(): Record<string, ecs.Secret>;
}

/**
 * Container Configuration Adapter
 * Converts BackendStackProps to ContainerConfigDomain
 * Integrates custom configurations from users with default configurations
 * Following layered architecture: loads secrets from metadata (similar to RdsDatabaseConfigAdapter)
 */
export class ContainerConfigAdapter implements IContainerConfigAdapter {
  public readonly scope: Construct;
  public readonly environment: string;
  public readonly containerPort: number;
  public readonly databaseConfig: IRdsDatabaseConfigDomain;
  public readonly domainName?: string;
  public readonly containerConfigRequests?: ContainerConfigRequests;

  constructor(props: IContainerConfigAdapterProps) {
    this.scope = props.scope;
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
   * Load custom secrets from AWS Secrets Manager
   * Following the same pattern as RdsDatabaseConfigAdapter
   * Converts metadata (CustomSecretsRequests) to actual ecs.Secret objects
   * Supports multiple secrets from different AWS Secrets Manager entries
   * Gracefully skips secrets that don't exist (for auto-discovery pattern)
   */
  public loadCustomSecrets(): Record<string, ecs.Secret> {
    if (!this.containerConfigRequests?.customSecretsRequests?.hasSecrets()) {
      return {};
    }

    const customSecretsRequests = this.containerConfigRequests.customSecretsRequests;
    const customSecrets: Record<string, ecs.Secret> = {};
    let loadedSecretsCount = 0;
    let skippedSecretsCount = 0;

    // Load each secret configuration
    for (let i = 0; i < customSecretsRequests.secretConfigurations.length; i++) {
      const config = customSecretsRequests.secretConfigurations[i];
      const secretId = config.secretName || config.secretArn || `Secret${i}`;
      
      try {
        // Load secret from AWS Secrets Manager using metadata
        let secret: secretsmanager.ISecret;
        
        if (config.secretArn) {
          // Load by ARN (similar to RDS pattern)
          secret = secretsmanager.Secret.fromSecretCompleteArn(
            this.scope,
            `CustomSecret${i}FromArn`,
            config.secretArn
          );
        } else if (config.secretName) {
          // Load by name - this doesn't validate existence at synth time
          // Actual validation happens at runtime by ECS
          secret = secretsmanager.Secret.fromSecretNameV2(
            this.scope,
            `CustomSecret${i}FromName`,
            config.secretName
          );
        } else {
          console.log(`⏭️  Skipping secret configuration ${i}: no secretName or secretArn provided`);
          skippedSecretsCount++;
          continue;
        }

        // Map secret keys to environment variables
        for (const mapping of config.keyMappings) {
          customSecrets[mapping.envVarName] = ecs.Secret.fromSecretsManager(
            secret,
            mapping.secretKey
          );
        }

        loadedSecretsCount++;
        console.log(`✅ Configured ${config.keyMappings.length} secret mappings from ${secretId}`);
      } catch (error) {
        // This catches CDK-level errors (not runtime errors)
        console.log(`⏭️  Skipping ${secretId}: ${error instanceof Error ? error.message : String(error)}`);
        skippedSecretsCount++;
      }
    }

    const totalMappings = Object.keys(customSecrets).length;
    console.log(`\n📊 Custom Secrets Summary:`);
    console.log(`   - Secrets configured: ${loadedSecretsCount}`);
    console.log(`   - Secrets skipped: ${skippedSecretsCount}`);
    console.log(`   - Total secret mappings: ${totalMappings}`);
    
    if (totalMappings === 0) {
      console.log(`   ℹ️  No custom secrets configured - using default configuration only`);
    } else {
      console.log(`   ✅ Custom secrets will be loaded at container runtime`);
      console.log(`   ⚠️  Note: Secrets must exist in AWS Secrets Manager or container will fail to start`);
    }

    return customSecrets;
  }

  /**
   * Convert to domain
   * Merges default configuration with custom configuration
   * Loads custom secrets from metadata (following layered architecture)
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

    // Load custom secrets from metadata (adapter responsibility)
    const customSecrets = this.loadCustomSecrets();

    // Merge custom configuration with default configuration
    return ContainerConfigDomain.buildWithCustomConfig(
      defaultEnvironmentVariables,
      defaultSecrets,
      this.containerConfigRequests.customEnvironmentVariables,
      customSecrets,
      this.containerConfigRequests.overrideDefaults
    );
  }

  /**
   * Static factory method to build the adapter
   */
  static build(
    scope: Construct,
    backendStackProps: BackendStackProps,
    environment: string,
    containerPort: number,
    databaseConfig: IRdsDatabaseConfigDomain,
    domainName?: string
  ): IContainerConfigAdapter {
    return new ContainerConfigAdapter({
      scope,
      backendStackProps,
      environment,
      containerPort,
      databaseConfig,
      domainName,
    });
  }
}

