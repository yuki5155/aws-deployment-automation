#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import {
  BackendStack,
  getEnvironment,
  getCdkDefaultAccount,
  getCdkDefaultRegion,
  STACK_TYPES,
  createStackName,
  createDefaultTags
} from 'automation-deploy-template-iac';

(async () => {
  const app = new cdk.App();
  
  const projectName = app.node.tryGetContext('projectName') || 'test-lib';
  const environment = getEnvironment(app);
  const stackName = createStackName(projectName, environment, STACK_TYPES.BACKEND);
  
  console.log('=== Deploying Backend Stack (ECR Only) from NPM Package ===');
  console.log(`Project Name: ${projectName}`);
  console.log(`Environment: ${environment}`);
  console.log(`Stack Name: ${stackName}`);
  console.log('🏗️ ECR-only mode: Will create ECR repository but skip ECS services');
  
  try {
    new BackendStack(app, stackName, {
      projectName,
      environment,
      isDatabaseStackDeployed: false,
      containerPort: 8000,
      imageTag: 'latest',
      cpu: 256,
      memory: 512,
      desiredCount: 1,
      env: {
        account: getCdkDefaultAccount(),
        region: getCdkDefaultRegion()
      },
      tags: createDefaultTags(projectName, environment, STACK_TYPES.BACKEND, 'standard')
    });
    
    console.log(`✅ Successfully created ${stackName} (ECR Only)`);
  } catch (error) {
    console.error('❌ Failed to create BackendStack:', (error as Error).message);
    process.exit(1);
  }
})();

