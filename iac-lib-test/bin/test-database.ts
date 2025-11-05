#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import {
  DatabaseStack,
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
const minCapacity = parseFloat(app.node.tryGetContext('minCapacity') || '0.5');
const maxCapacity = parseFloat(app.node.tryGetContext('maxCapacity') || '2');
const autoPauseMinutes = parseInt(app.node.tryGetContext('autoPauseMinutes') || '60');

const stackName = createStackName(projectName, environment, STACK_TYPES.DATABASE);

console.log('=== Deploying Database Stack from NPM Package ===');
console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Stack Name: ${stackName}`);
console.log(`Min Capacity: ${minCapacity} ACU`);
console.log(`Max Capacity: ${maxCapacity} ACU`);
console.log(`Auto Pause: ${autoPauseMinutes} minutes`);

try {
  // Create Database Stack using the published npm package
  new DatabaseStack(app, stackName, {
    projectName,
    environment,
    minCapacity,
    maxCapacity,
    autoPauseMinutes,
    env: {
      account: getCdkDefaultAccount(),
      region: getCdkDefaultRegion()
    },
    tags: createDefaultTags(projectName, environment, STACK_TYPES.DATABASE, 'database')
  });

  console.log(`✅ Successfully created ${stackName} with capacity: ${minCapacity}-${maxCapacity} ACU`);
} catch (error) {
  console.error('❌ Failed to create DatabaseStack:', (error as Error).message);
  process.exit(1);
}

