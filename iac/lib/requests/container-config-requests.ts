import * as ecs from 'aws-cdk-lib/aws-ecs';

/**
 * Request interface for custom environment variables configuration
 * These will be merged with default environment variables
 */
export interface ICustomEnvironmentVariables {
  readonly [key: string]: string;
}

/**
 * Request interface for custom secrets configuration
 * These will be merged with default secrets (e.g., database credentials)
 */
export interface ICustomSecrets {
  readonly [key: string]: ecs.Secret;
}

/**
 * Request interface for container configuration
 * Allows users to provide custom environment variables and secrets from bin files
 */
export interface IContainerConfigRequests {
  readonly customEnvironmentVariables?: ICustomEnvironmentVariables;
  readonly customSecrets?: ICustomSecrets;
  readonly overrideDefaults?: boolean; // If true, replaces defaults; if false, merges with defaults
}

/**
 * Container Configuration Requests
 * Handles validation and structuring of custom environment variables and secrets
 */
export class ContainerConfigRequests implements IContainerConfigRequests {
  public readonly customEnvironmentVariables?: ICustomEnvironmentVariables;
  public readonly customSecrets?: ICustomSecrets;
  public readonly overrideDefaults: boolean;

  constructor(
    customEnvironmentVariables?: ICustomEnvironmentVariables,
    customSecrets?: ICustomSecrets,
    overrideDefaults: boolean = false
  ) {
    this.customEnvironmentVariables = customEnvironmentVariables;
    this.customSecrets = customSecrets;
    this.overrideDefaults = overrideDefaults;
    
    // Validate inputs
    this.validate();
  }

  /**
   * Validate the custom configuration
   */
  private validate(): void {
    // Validate environment variables
    if (this.customEnvironmentVariables) {
      for (const [key, value] of Object.entries(this.customEnvironmentVariables)) {
        if (typeof key !== 'string' || key.trim() === '') {
          throw new Error(`Invalid environment variable key: ${key}`);
        }
        if (typeof value !== 'string') {
          throw new Error(`Environment variable value for '${key}' must be a string`);
        }
      }
    }

    // Validate secrets (basic check - ecs.Secret validation will be done by CDK)
    if (this.customSecrets) {
      for (const [key, _value] of Object.entries(this.customSecrets)) {
        if (typeof key !== 'string' || key.trim() === '') {
          throw new Error(`Invalid secret key: ${key}`);
        }
      }
    }
  }

  /**
   * Check if custom environment variables are provided
   */
  public hasCustomEnvironmentVariables(): boolean {
    return !!(this.customEnvironmentVariables && Object.keys(this.customEnvironmentVariables).length > 0);
  }

  /**
   * Check if custom secrets are provided
   */
  public hasCustomSecrets(): boolean {
    return !!(this.customSecrets && Object.keys(this.customSecrets).length > 0);
  }

  /**
   * Check if any custom configuration is provided
   */
  public hasCustomConfiguration(): boolean {
    return this.hasCustomEnvironmentVariables() || this.hasCustomSecrets();
  }

  /**
   * Static factory method to build ContainerConfigRequests
   */
  static build(
    customEnvironmentVariables?: ICustomEnvironmentVariables,
    customSecrets?: ICustomSecrets,
    overrideDefaults?: boolean
  ): ContainerConfigRequests {
    return new ContainerConfigRequests(
      customEnvironmentVariables,
      customSecrets,
      overrideDefaults
    );
  }

  /**
   * Static factory method to create an empty configuration
   */
  static buildEmpty(): ContainerConfigRequests {
    return new ContainerConfigRequests();
  }
}

