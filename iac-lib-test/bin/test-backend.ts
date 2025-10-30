#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import {
  BackendStack,
  getProjectName,
  getEnvironment,
  getContainerPort,
  getImageTag,
  getCpu,
  getMemory,
  getDesiredCount,
  getCdkDefaultAccount,
  getCdkDefaultRegion,
  STACK_TYPES,
  createStackName,
  createDefaultTags,
  CloudformationSdkUtils,
  RdsRequests,
  extractRootDomain,
  getBackendDomain
} from 'automation-deploy-template-iac';

(async () => {
  const app = new cdk.App();

  // Use helper functions from the published package
  const projectName = app.node.tryGetContext('projectName') || 'test-lib';
  const environment = getEnvironment(app);
  const rootDomain = app.node.tryGetContext('rootDomain') || process.env.ROOT_DOMAIN;
  const domainName = rootDomain ? getBackendDomain(extractRootDomain(rootDomain), environment) : undefined;
  const containerPort = getContainerPort(app);
  const imageTag = getImageTag();
  const cpu = getCpu();
  const memory = getMemory();
  const desiredCount = getDesiredCount();

  const stackName = createStackName(projectName, environment, STACK_TYPES.BACKEND);
  const databaseStackName = createStackName(projectName, environment, STACK_TYPES.DATABASE);

  // Check if database stack is deployed
  const databaseStack = await CloudformationSdkUtils.create(databaseStackName);
  const isDatabaseStackDeployed = databaseStack.isDeployed;
  const rdsRequests = isDatabaseStackDeployed ? RdsRequests.build(
    databaseStack.getOutputByKey('ClusterEndpoint'),
    databaseStack.getOutputByKey('ClusterPort'),
    databaseStack.getOutputByKey('DatabaseName'),
    databaseStack.getOutputByKey('SecretArn'),
    databaseStack.getOutputByKey('ClusterArn')
  ) : undefined;

  console.log('=== Deploying Backend Stack from NPM Package ===');
  console.log(`Project Name: ${projectName}`);
  console.log(`Environment: ${environment}`);
  console.log(`Stack Name: ${stackName}`);
  console.log(`Domain Name: ${domainName || 'Not specified'}`);
  console.log(`Image Tag: ${imageTag}`);
  console.log(`Container Port: ${containerPort}`);
  console.log(`CPU: ${cpu}`);
  console.log(`Memory: ${memory}`);
  console.log(`Desired Count: ${desiredCount}`);
  console.log(`Database Stack Name: ${databaseStackName}`);
  console.log(`Database Stack Deployed: ${isDatabaseStackDeployed}`);

  try {
    // Create Backend Stack using the published npm package
    new BackendStack(app, stackName, {
      projectName,
      environment,
      domainName,
      databaseStackName,
      isDatabaseStackDeployed,
      rdsRequests,
      containerPort,
      imageTag,
      cpu,
      memory,
      desiredCount,
      env: {
        account: getCdkDefaultAccount(),
        region: getCdkDefaultRegion()
      },
      tags: createDefaultTags(projectName, environment, STACK_TYPES.BACKEND, 'standard')
    });

    console.log(`✅ Successfully created ${stackName}`);
  } catch (error) {
    console.error('❌ Failed to create BackendStack:', (error as Error).message);
    process.exit(1);
  }
})();

