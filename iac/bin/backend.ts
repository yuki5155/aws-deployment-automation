#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { BackendStack } from '../lib/backend-stack';
import { getProjectName, getEnvironment, getContainerPort, getImageTag, getCpu, getMemory, getDesiredCount, getCdkDefaultAccount, getCdkDefaultRegion } from '../lib/config/env';
import { getBackendDomain } from '../lib/utils/domain-utils';
import { STACK_TYPES, createStackName, createDefaultTags } from '../lib/config/constants';
import { CloudformationSdkUtils } from '../lib/utils/sdks/cloudformation-sdk-utils';
import { RdsRequests } from '../lib/requests/rds-requests';
import { ContainerConfigRequests } from '../lib/requests/container-config-requests';
import { CustomSecretsRequests } from '../lib/requests/custom-secrets-requests';

(async () => {
  const app = new cdk.App();
  const projectName = getProjectName();

  // Context から設定を取得
  const environment = getEnvironment(app, 'dev');
  const rootDomain = app.node.tryGetContext('rootDomain') || process.env.ROOT_DOMAIN;
  const domainName = rootDomain ? getBackendDomain(rootDomain, environment) : undefined;
  const containerPort = getContainerPort(app);
  const imageTag = getImageTag();
  const cpu = getCpu();
  const memory = getMemory();
  const desiredCount = getDesiredCount();
  //const databaseStackName = app.node.tryGetContext('databaseStackName') || `${projectName}-${environment}-DatabaseStack`;

  const stackName = createStackName(projectName, environment, STACK_TYPES.BACKEND);

  const databaseStackName = createStackName(projectName, environment, STACK_TYPES.DATABASE);

  // check the database stack is already deployed via sdk
  const databaseStack = await CloudformationSdkUtils.create(databaseStackName);
  const isDatabaseStackDeployed = databaseStack.isDeployed;
  const rdsSecretArn = databaseStack.getOutputByKey('SecretArn');
  const rdsRequests = RdsRequests.build(databaseStack.getOutputByKey('ClusterEndpoint'), databaseStack.getOutputByKey('ClusterPort'), databaseStack.getOutputByKey('DatabaseName'), databaseStack.getOutputByKey('SecretArn'), databaseStack.getOutputByKey('ClusterArn'));

  console.log('=========================');
  console.log(`Project Name: ${projectName}`);
  console.log(`Environment: ${environment}`);
  console.log(`Stack Name: ${stackName}`);
  console.log(`Domain Name: ${domainName}`);
  console.log(`Image Tag: ${imageTag}`);
  console.log(`Container Port: ${containerPort}`);
  console.log(`CPU: ${cpu}`);
  console.log(`Memory: ${memory}`);
  console.log(`Desired Count: ${desiredCount}`);
  console.log(`Database Stack Name: ${databaseStackName}`);
  console.log(`RDS Secret ARN: ${rdsSecretArn}`);

  // ============================================================================
  // CUSTOM CONTAINER CONFIGURATION
  // ============================================================================
  // Configure custom environment variables and secrets for ECS containers
  // Following layered architecture: pass only metadata, adapter will load secrets
  // To use: deploy the secrets stack first with `cdk deploy <SecretsStackName>`
  // Then pass the secret name via context: --context customSecretName=<secret-name>
  // ============================================================================

  // ============================================================================
  // AUTOMATIC SECRET DISCOVERY
  // ============================================================================
  // Automatically discovers and loads secrets based on naming convention
  // Pattern: ${projectName}-${environment}-{custom-secrets, api-keys, third-party-secrets, encryption-secrets}
  // Secrets that don't exist will be gracefully skipped
  // ============================================================================
  
  console.log(`\n📝 Custom Configuration: Auto-discovery mode`);
  console.log(`Looking for secrets with pattern: ${projectName}-${environment}-*`);
  
  // Define expected secrets and their key mappings
  const secretConfigurations = [
    {
      // Main custom secrets (from SecretsStack)
      secretName: `${projectName}-${environment}-custom-secrets`,
      keyMappings: [
        { envVarName: 'CUSTOM_API_KEY', secretKey: 'api-key' },
        { envVarName: 'CUSTOM_API_TOKEN', secretKey: 'api-token' },
        { envVarName: 'STRIPE_API_KEY', secretKey: 'stripe-api-key' },
        { envVarName: 'SENDGRID_API_KEY', secretKey: 'sendgrid-api-key' },
        { envVarName: 'ENCRYPTION_KEY', secretKey: 'encryption-key' },
        { envVarName: 'JWT_SECRET', secretKey: 'jwt-secret' },
      ],
    },
    {
      // Optional: API keys secret
      secretName: `${projectName}-${environment}-api-keys`,
      keyMappings: [
        { envVarName: 'EXTERNAL_API_KEY', secretKey: 'external-api-key' },
        { envVarName: 'PAYMENT_API_KEY', secretKey: 'payment-api-key' },
      ],
    },
    {
      // Optional: Third-party service credentials
      secretName: `${projectName}-${environment}-third-party-secrets`,
      keyMappings: [
        { envVarName: 'TWILIO_AUTH_TOKEN', secretKey: 'twilio-auth-token' },
        { envVarName: 'AWS_S3_ACCESS_KEY', secretKey: 's3-access-key' },
      ],
    },
  ];

  // Build custom secrets requests with all potential secrets
  // Adapter will gracefully handle secrets that don't exist
  const customSecretsRequests = CustomSecretsRequests.buildFromMultiple(secretConfigurations);

  // Build container configuration with custom environment variables and secrets metadata
  const containerConfigRequests = ContainerConfigRequests.build(
    {
      // Custom environment variables
      CUSTOM_ENV_VAR: 'production-value',
      FEATURE_FLAG_ENABLED: 'true',
      LOG_LEVEL: environment === 'production' ? 'info' : 'debug',
      CUSTOM_API_ENDPOINT: 'https://api.example.com',
    },
    customSecretsRequests
  );

  console.log(`✅ Custom container configuration prepared`);
  console.log(`   - Custom environment variables: 4`);
  console.log(`   - Secret configurations to check: ${customSecretsRequests.secretConfigurations.length}`);
  console.log(`   - Total potential secret mappings: ${customSecretsRequests.getTotalMappingsCount()}`);
  console.log(`   - Adapter will load secrets that exist and skip those that don't`);

  try {
    // BackendStackを作成
    new BackendStack(app, stackName, {
      projectName,
      environment: environment,
      domainName,
      imageTag,
      containerPort,
      cpu,
      memory,
      desiredCount,
      databaseStackName,
      isDatabaseStackDeployed,
      rdsRequests,
      containerConfigRequests,
      /* If you don't specify 'env', this stack will be environment-agnostic.
       * Account/Region-dependent features and context lookups will not work,
       * but a single synthesized template can be deployed anywhere. */

      /* Uncomment the next line to specialize this stack for the AWS Account
       * and Region that are implied by the current CLI configuration. */
      env: { account: getCdkDefaultAccount(), region: getCdkDefaultRegion() },

      /* Uncomment the next line if you know exactly what Account and Region you
       * want to deploy the stack to. */
      // env: { account: '123456789012', region: 'us-east-1' },

      /* For more information, see https://docs.aws.amazon.com/cdk/latest/guide/environments.html */
      tags: createDefaultTags(projectName, environment, STACK_TYPES.BACKEND, 'backend')
    });

    console.log(`Successfully created ${stackName}`);
  } catch (error) {
    console.error('Failed to create BackendStack:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
})(); 