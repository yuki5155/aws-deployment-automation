#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/database-stack';
import { getProjectName, getEnvironment, getCdkDefaultAccount, getCdkDefaultRegion } from '../lib/config/env';
import { STACK_TYPES, createStackName, createDefaultTags } from '../lib/config/constants';

const app = new cdk.App();
const projectName = getProjectName();

// Context から設定を取得
const environment = getEnvironment(app, 'dev');
const minCapacity = parseFloat(app.node.tryGetContext('minCapacity') || '0.5');
const maxCapacity = parseFloat(app.node.tryGetContext('maxCapacity') || '2');
const autoPauseMinutes = parseInt(app.node.tryGetContext('autoPauseMinutes') || '60');

const stackName = createStackName(projectName, environment, STACK_TYPES.DATABASE);

console.log('=========================');
console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Stack Name: ${stackName}`);
console.log(`Min Capacity: ${minCapacity} ACU`);
console.log(`Max Capacity: ${maxCapacity} ACU`);
console.log(`Auto Pause: ${autoPauseMinutes} minutes`);

try {
  // DatabaseStackを作成
  new DatabaseStack(app, stackName, {
    projectName,
    environment: environment,
    minCapacity,
    maxCapacity,
    autoPauseMinutes,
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
    tags: createDefaultTags(projectName, environment, STACK_TYPES.DATABASE, 'database')
  });

  console.log(`Successfully created ${stackName} with capacity: ${minCapacity}-${maxCapacity} ACU`);
} catch (error) {
  console.error('Failed to create DatabaseStack:', error instanceof Error ? error.message : String(error));
  process.exit(1);
}
