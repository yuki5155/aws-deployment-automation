#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as path from 'path';
import { BackendStack } from '../lib/backend-stack';
import { getProjectName, getEnvironment, getContainerPort, getImageTag, getCpu, getMemory, getDesiredCount, getCdkDefaultAccount, getCdkDefaultRegion } from '../lib/config/env';
import { getBackendDomain } from '../lib/utils/domain-utils';
import { STACK_TYPES, createStackName, createDefaultTags } from '../lib/config/constants';
import { CloudformationSdkUtils } from '../lib/utils/sdks/cloudformation-sdk-utils';
import { RdsRequests } from '../lib/requests/rds-requests';
import { ContainerConfigRequests } from '../lib/requests/container-config-requests';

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
  // CUSTOM CONTAINER CONFIGURATION (Optional)
  // ============================================================================
  // You can optionally configure custom environment variables and secrets
  // that will be passed to your ECS containers.
  //
  // Example 1: Add custom environment variables (merged with defaults)
  // const containerConfigRequests = ContainerConfigRequests.build(
  //   {
  //     CUSTOM_ENV_VAR: 'custom-value',
  //     API_KEY: 'your-api-key',
  //     FEATURE_FLAG_ENABLED: 'true'
  //   }
  // );
  //
  // Example 2: Add custom secrets from AWS Secrets Manager
  // const mySecret = secretsmanager.Secret.fromSecretNameV2(
  //   app,
  //   'MyCustomSecret',
  //   'my-secret-name'
  // );
  // const containerConfigRequests = ContainerConfigRequests.build(
  //   undefined, // No custom env vars
  //   {
  //     MY_SECRET_KEY: ecs.Secret.fromSecretsManager(mySecret, 'key'),
  //     ANOTHER_SECRET: ecs.Secret.fromSecretsManager(mySecret, 'another-key')
  //   }
  // );
  //
  // Example 3: Add both environment variables and secrets
  // const containerConfigRequests = ContainerConfigRequests.build(
  //   {
  //     CUSTOM_ENV_VAR: 'custom-value',
  //     FEATURE_FLAG_ENABLED: 'true'
  //   },
  //   {
  //     API_SECRET: ecs.Secret.fromSecretsManager(mySecret, 'api-key')
  //   }
  // );
  //
  // Example 4: Override defaults (replaces all default env vars/secrets)
  // const containerConfigRequests = ContainerConfigRequests.build(
  //   { CUSTOM_ENV: 'value' },
  //   { CUSTOM_SECRET: ecs.Secret.fromSecretsManager(mySecret) },
  //   true // overrideDefaults = true
  // );
  //
  // By default (overrideDefaults = false), custom configurations are merged with
  // the default configurations. Custom values take precedence in case of conflicts.
  // ============================================================================

  // Uncomment and configure as needed:
  // const containerConfigRequests = ContainerConfigRequests.build(
  //   {
  //     // Add your custom environment variables here
  //   },
  //   {
  //     // Add your custom secrets here
  //   }
  // );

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
      // Uncomment to use custom container configuration:
      // containerConfigRequests,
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