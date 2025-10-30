/**
 * Request interface for a single secret configuration
 * Maps a secret (by name or ARN) to environment variables
 */
export interface ISecretConfiguration {
  /**
   * Secret name in AWS Secrets Manager (e.g., "myapp-dev-api-keys")
   */
  readonly secretName?: string;
  
  /**
   * Secret ARN in AWS Secrets Manager (alternative to secretName)
   */
  readonly secretArn?: string;
  
  /**
   * Mappings from secret keys to environment variable names
   */
  readonly keyMappings: ISecretKeyMapping[];
}

/**
 * Request interface for secret key mapping
 * Maps environment variable names to secret keys in AWS Secrets Manager
 */
export interface ISecretKeyMapping {
  /**
   * Environment variable name (e.g., "CUSTOM_API_KEY")
   */
  readonly envVarName: string;
  
  /**
   * Secret key in AWS Secrets Manager (e.g., "api-key")
   */
  readonly secretKey: string;
}

/**
 * Request interface for custom secrets configuration
 * Contains only metadata - the adapter will handle actual secret loading
 * Supports multiple secrets from different AWS Secrets Manager entries
 */
export interface ICustomSecretsRequests {
  readonly secretConfigurations: ISecretConfiguration[];
}

/**
 * Custom Secrets Requests
 * Handles validation and structuring of custom secrets metadata
 * Following the same pattern as RdsRequests - only metadata, no loaded resources
 * Supports multiple secrets (e.g., api-keys, database-credentials, third-party-tokens)
 */
export class CustomSecretsRequests implements ICustomSecretsRequests {
  public readonly secretConfigurations: ISecretConfiguration[];

  constructor(secretConfigurations: ISecretConfiguration[]) {
    this.secretConfigurations = secretConfigurations;
    
    // Validate inputs
    this.validate();
  }

  /**
   * Validate the custom secrets configuration
   */
  private validate(): void {
    if (this.secretConfigurations.length === 0) {
      throw new Error('CustomSecretsRequests requires at least one secret configuration');
    }

    for (const config of this.secretConfigurations) {
      // Must have either secretName or secretArn
      if (!config.secretName && !config.secretArn) {
        throw new Error('Each secret configuration requires either secretName or secretArn');
      }

      // Validate secret key mappings
      if (!config.keyMappings || config.keyMappings.length === 0) {
        throw new Error('Each secret configuration must have at least one key mapping');
      }

      for (const mapping of config.keyMappings) {
        if (!mapping.envVarName || mapping.envVarName.trim() === '') {
          throw new Error('Secret key mapping must have a valid envVarName');
        }
        if (!mapping.secretKey || mapping.secretKey.trim() === '') {
          throw new Error('Secret key mapping must have a valid secretKey');
        }
      }
    }
  }

  /**
   * Check if custom secrets are configured
   */
  public hasSecrets(): boolean {
    return this.secretConfigurations.length > 0 && 
           this.secretConfigurations.some(config => config.keyMappings.length > 0);
  }

  /**
   * Get total number of secret mappings across all secrets
   */
  public getTotalMappingsCount(): number {
    return this.secretConfigurations.reduce(
      (total, config) => total + config.keyMappings.length,
      0
    );
  }

  /**
   * Get all secret identifiers (names or ARNs)
   */
  public getSecretIdentifiers(): string[] {
    return this.secretConfigurations.map(config => 
      config.secretName || config.secretArn || 'unknown'
    );
  }

  /**
   * Static factory method to build from a single secret name
   * For simple use cases with one secret
   */
  static buildFromName(
    secretName: string,
    keyMappings: ISecretKeyMapping[]
  ): CustomSecretsRequests {
    return new CustomSecretsRequests([
      {
        secretName,
        keyMappings,
      },
    ]);
  }

  /**
   * Static factory method to build from a single secret ARN
   * For simple use cases with one secret
   */
  static buildFromArn(
    secretArn: string,
    keyMappings: ISecretKeyMapping[]
  ): CustomSecretsRequests {
    return new CustomSecretsRequests([
      {
        secretArn,
        keyMappings,
      },
    ]);
  }

  /**
   * Static factory method to build from multiple secrets
   * For complex use cases with multiple secret sources
   * 
   * Example:
   * CustomSecretsRequests.buildFromMultiple([
   *   {
   *     secretName: 'myapp-dev-api-keys',
   *     keyMappings: [
   *       { envVarName: 'STRIPE_KEY', secretKey: 'stripe-api-key' },
   *       { envVarName: 'SENDGRID_KEY', secretKey: 'sendgrid-api-key' }
   *     ]
   *   },
   *   {
   *     secretName: 'myapp-dev-database',
   *     keyMappings: [
   *       { envVarName: 'EXTERNAL_DB_USER', secretKey: 'username' },
   *       { envVarName: 'EXTERNAL_DB_PASSWORD', secretKey: 'password' }
   *     ]
   *   }
   * ])
   */
  static buildFromMultiple(
    secretConfigurations: ISecretConfiguration[]
  ): CustomSecretsRequests {
    return new CustomSecretsRequests(secretConfigurations);
  }

  /**
   * Static factory method to create an empty configuration
   */
  static buildEmpty(): CustomSecretsRequests {
    return new CustomSecretsRequests([]);
  }
}
