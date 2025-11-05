import { CustomSecretsRequests } from './custom-secrets-requests';

/**
 * Request interface for custom environment variables configuration
 * These will be merged with default environment variables
 */
export interface ICustomEnvironmentVariables {
  readonly [key: string]: string;
}

/**
 * Request interface for container configuration
 * Allows users to provide custom environment variables and secrets metadata from bin files
 * Following layered architecture: bin file provides metadata, adapter handles resource loading
 */
export interface IContainerConfigRequests {
  readonly customEnvironmentVariables?: ICustomEnvironmentVariables;
  readonly customSecretsRequests?: CustomSecretsRequests;
  readonly overrideDefaults?: boolean; // If true, replaces defaults; if false, merges with defaults
}

/**
 * Container Configuration Requests
 * Handles validation and structuring of custom environment variables and secrets metadata
 * Following layered architecture: only metadata is stored here, adapter handles resource loading
 */
export class ContainerConfigRequests implements IContainerConfigRequests {
  public readonly customEnvironmentVariables?: ICustomEnvironmentVariables;
  public readonly customSecretsRequests?: CustomSecretsRequests;
  public readonly overrideDefaults: boolean;

  constructor(
    customEnvironmentVariables?: ICustomEnvironmentVariables,
    customSecretsRequests?: CustomSecretsRequests,
    overrideDefaults: boolean = false
  ) {
    this.customEnvironmentVariables = customEnvironmentVariables;
    this.customSecretsRequests = customSecretsRequests;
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

    // CustomSecretsRequests has its own validation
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
    return !!(this.customSecretsRequests && this.customSecretsRequests.hasSecrets());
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
    customSecretsRequests?: CustomSecretsRequests,
    overrideDefaults?: boolean
  ): ContainerConfigRequests {
    return new ContainerConfigRequests(
      customEnvironmentVariables,
      customSecretsRequests,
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

