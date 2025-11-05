#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import {
  SecretsStack,
  getProjectName,
  getEnvironment,
  getCdkDefaultAccount,
  getCdkDefaultRegion,
  STACK_TYPES,
  createStackName,
  createDefaultTags
} from 'automation-deploy-template-iac';

const app = new cdk.App();

// Use helper functions from the published package
const projectName = app.node.tryGetContext('projectName') || 'test-lib';
const environment = getEnvironment(app);

const stackName = createStackName(projectName, environment, STACK_TYPES.SECRETS);

console.log('=== Deploying Secrets Stack from NPM Package ===');
console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Stack Name: ${stackName}`);

try {
  // Create Secrets Stack using the published npm package
  new SecretsStack(app, stackName, {
    projectName,
    environment,
    env: {
      account: getCdkDefaultAccount(),
      region: getCdkDefaultRegion()
    },
    tags: createDefaultTags(projectName, environment, STACK_TYPES.SECRETS, 'secrets-management')
  });

  console.log(`✅ Successfully created ${stackName}`);
  console.log('\nTo deploy this stack:');
  console.log(`  cdk deploy ${stackName}`);
  console.log('\nAfter deployment, the secrets will be automatically discovered by backend stack.');
} catch (error) {
  console.error('❌ Failed to create SecretsStack:', (error as Error).message);
  process.exit(1);
}

