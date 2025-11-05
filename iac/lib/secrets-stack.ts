import * as cdk from 'aws-cdk-lib';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { createStackName, STACK_TYPES } from './config/constants';

export interface SecretsStackProps extends cdk.StackProps {
  projectName: string;
  environment?: string;
}

/**
 * Secrets Stack
 * Creates test secrets in AWS Secrets Manager for custom container configuration testing
 */
export class SecretsStack extends cdk.Stack {
  public readonly customSecret: secretsmanager.Secret;
  public readonly apiKeysSecret: secretsmanager.Secret;
  public readonly thirdPartySecret: secretsmanager.Secret;
  public readonly secretName: string;
  public readonly secretArn: string;

  constructor(scope: Construct, id: string, props: SecretsStackProps) {
    super(scope, id, props);

    const environment = props.environment || 'dev';
    const projectName = props.projectName;

    // Create secret name following project naming convention
    this.secretName = `${projectName}-${environment}-custom-secrets`;

    // ============================================================================
    // Secret 1: Main custom secrets (primary secret)
    // ============================================================================
    this.customSecret = new secretsmanager.Secret(this, 'CustomSecret', {
      secretName: this.secretName,
      description: `Custom secrets for ${projectName} ${environment} environment - used for testing custom container configuration`,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          // API keys and tokens
          'api-key': 'test-api-key-value',
          'api-token': 'test-api-token-value',
          
          // Third-party service credentials
          'stripe-api-key': 'sk_test_example_stripe_key',
          'sendgrid-api-key': 'SG.test_sendgrid_key',
          
          // Custom application secrets
          'encryption-key': 'test-encryption-key',
          'jwt-secret': 'test-jwt-secret',
          
          // Feature flags and config
          'feature-flag-key': 'test-feature-key',
        }),
        generateStringKey: 'password', // This will be auto-generated
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For testing - allows easy cleanup
    });

    this.secretArn = this.customSecret.secretArn;

    // ============================================================================
    // Secret 2: API keys (for testing multiple secrets)
    // ============================================================================
    this.apiKeysSecret = new secretsmanager.Secret(this, 'ApiKeysSecret', {
      secretName: `${projectName}-${environment}-api-keys`,
      description: `API keys for ${projectName} ${environment} environment - testing multiple secrets`,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          'external-api-key': 'test-external-api-key',
          'payment-api-key': 'test-payment-api-key',
        }),
        generateStringKey: 'generated-key',
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // ============================================================================
    // Secret 3: Third-party secrets (for testing multiple secrets)
    // ============================================================================
    this.thirdPartySecret = new secretsmanager.Secret(this, 'ThirdPartySecret', {
      secretName: `${projectName}-${environment}-third-party-secrets`,
      description: `Third-party service credentials for ${projectName} ${environment} environment`,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          'twilio-auth-token': 'test-twilio-auth-token',
          's3-access-key': 'test-s3-access-key',
        }),
        generateStringKey: 'generated-key',
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Output secret information
    new cdk.CfnOutput(this, 'SecretName', {
      value: this.secretName,
      description: 'Name of the primary custom secrets',
      exportName: `${this.stackName}-SecretName`,
    });

    new cdk.CfnOutput(this, 'SecretArn', {
      value: this.secretArn,
      description: 'ARN of the primary custom secrets',
      exportName: `${this.stackName}-SecretArn`,
    });

    new cdk.CfnOutput(this, 'ApiKeysSecretName', {
      value: this.apiKeysSecret.secretName,
      description: 'Name of the API keys secret',
    });

    new cdk.CfnOutput(this, 'ThirdPartySecretName', {
      value: this.thirdPartySecret.secretName,
      description: 'Name of the third-party secrets',
    });

    // Output instructions
    new cdk.CfnOutput(this, 'UsageInstructions', {
      value: `Secrets are automatically discovered by backend stack. No --context needed!`,
      description: 'How to use these secrets',
    });

    console.log('=========================');
    console.log('✅ Secrets Stack Configuration');
    console.log(`Project Name: ${projectName}`);
    console.log(`Environment: ${environment}`);
    console.log('=========================');
    console.log('📝 Secret 1: custom-secrets');
    console.log(`   Name: ${this.secretName}`);
    console.log('   Keys: api-key, api-token, stripe-api-key, sendgrid-api-key,');
    console.log('         encryption-key, jwt-secret, feature-flag-key');
    console.log('');
    console.log('📝 Secret 2: api-keys');
    console.log(`   Name: ${this.apiKeysSecret.secretName}`);
    console.log('   Keys: external-api-key, payment-api-key');
    console.log('');
    console.log('📝 Secret 3: third-party-secrets');
    console.log(`   Name: ${this.thirdPartySecret.secretName}`);
    console.log('   Keys: twilio-auth-token, s3-access-key');
    console.log('=========================');
    console.log('🚀 All secrets will be automatically discovered by backend stack!');
    console.log('=========================');
  }

  /**
   * Get the stack name for secrets stack
   */
  static getStackName(projectName: string, environment: string): string {
    return createStackName(projectName, environment, STACK_TYPES.SECRETS);
  }
}

