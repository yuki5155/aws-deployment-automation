import * as ecs from 'aws-cdk-lib/aws-ecs';
import { ICustomEnvironmentVariables } from '../../requests/container-config-requests';

/**
 * Domain interface for container configuration
 * Represents the business logic for managing environment variables and secrets
 */
export interface IContainerConfigDomain {
  readonly environmentVariables: Record<string, string>;
  readonly secrets: Record<string, ecs.Secret>;
  mergeEnvironmentVariables(additional: Record<string, string>): Record<string, string>;
  mergeSecrets(additional: Record<string, ecs.Secret>): Record<string, ecs.Secret>;
  getEnvironmentVariables(): Record<string, string>;
  getSecrets(): Record<string, ecs.Secret>;
}

/**
 * Container Configuration Domain
 * Manages the business logic for combining default and custom configurations
 */
export class ContainerConfigDomain implements IContainerConfigDomain {
  public readonly environmentVariables: Record<string, string>;
  public readonly secrets: Record<string, ecs.Secret>;
  private readonly overrideDefaults: boolean;

  constructor(
    environmentVariables: Record<string, string> = {},
    secrets: Record<string, ecs.Secret> = {},
    overrideDefaults: boolean = false
  ) {
    this.environmentVariables = { ...environmentVariables };
    this.secrets = { ...secrets };
    this.overrideDefaults = overrideDefaults;
  }

  /**
   * Merge additional environment variables with existing ones
   * If overrideDefaults is true, custom values replace defaults
   * If overrideDefaults is false, custom values are added alongside defaults
   */
  public mergeEnvironmentVariables(additional: Record<string, string>): Record<string, string> {
    if (this.overrideDefaults) {
      // Custom configuration completely replaces defaults
      return { ...additional };
    } else {
      // Merge: custom values take precedence over defaults
      return {
        ...this.environmentVariables,
        ...additional,
      };
    }
  }

  /**
   * Merge additional secrets with existing ones
   * If overrideDefaults is true, custom values replace defaults
   * If overrideDefaults is false, custom values are added alongside defaults
   */
  public mergeSecrets(additional: Record<string, ecs.Secret>): Record<string, ecs.Secret> {
    if (this.overrideDefaults) {
      // Custom configuration completely replaces defaults
      return { ...additional };
    } else {
      // Merge: custom values take precedence over defaults
      return {
        ...this.secrets,
        ...additional,
      };
    }
  }

  /**
   * Get all environment variables (base configuration)
   */
  public getEnvironmentVariables(): Record<string, string> {
    return { ...this.environmentVariables };
  }

  /**
   * Get all secrets (base configuration)
   */
  public getSecrets(): Record<string, ecs.Secret> {
    return { ...this.secrets };
  }

  /**
   * Static factory method to build a domain with default configurations
   */
  static build(
    environmentVariables: Record<string, string>,
    secrets: Record<string, ecs.Secret>,
    overrideDefaults: boolean = false
  ): ContainerConfigDomain {
    return new ContainerConfigDomain(environmentVariables, secrets, overrideDefaults);
  }

  /**
   * Static factory method to build an empty domain
   */
  static buildEmpty(): ContainerConfigDomain {
    return new ContainerConfigDomain({}, {}, false);
  }

  /**
   * Static factory method to merge base configuration with custom configuration
   * customSecrets are already loaded ecs.Secret objects (loaded by adapter)
   */
  static buildWithCustomConfig(
    baseEnvironmentVariables: Record<string, string>,
    baseSecrets: Record<string, ecs.Secret>,
    customEnvironmentVariables?: ICustomEnvironmentVariables,
    customSecrets?: Record<string, ecs.Secret>,
    overrideDefaults: boolean = false
  ): ContainerConfigDomain {
    const domain = new ContainerConfigDomain(
      baseEnvironmentVariables,
      baseSecrets,
      overrideDefaults
    );

    // Create merged configuration
    const mergedEnvVars = customEnvironmentVariables
      ? domain.mergeEnvironmentVariables(customEnvironmentVariables)
      : domain.getEnvironmentVariables();

    const mergedSecrets = customSecrets
      ? domain.mergeSecrets(customSecrets)
      : domain.getSecrets();

    return new ContainerConfigDomain(mergedEnvVars, mergedSecrets, overrideDefaults);
  }
}

