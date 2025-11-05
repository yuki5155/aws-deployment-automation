#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { SecretsStack } from '../lib/secrets-stack';
import { getProjectName, getEnvironment, getCdkDefaultAccount, getCdkDefaultRegion } from '../lib/config/env';
import { createDefaultTags, STACK_TYPES } from '../lib/config/constants';

const app = new cdk.App();
const projectName = getProjectName();
const environment = getEnvironment(app, 'dev');

const stackName = SecretsStack.getStackName(projectName, environment);

console.log('=========================');
console.log('Secrets Stack Deployment');
console.log('=========================');
console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Stack Name: ${stackName}`);
console.log('=========================');

try {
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
  console.log('\nAfter deployment, use the secret in backend stack:');
  console.log(`  cdk deploy --context customSecretName=${projectName}-${environment}-custom-secrets`);
} catch (error) {
  console.error('❌ Failed to create SecretsStack:', error instanceof Error ? error.message : String(error));
  process.exit(1);
}

