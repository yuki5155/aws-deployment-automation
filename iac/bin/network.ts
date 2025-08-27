#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { NetworkStack } from '../lib/network-stack';
import { getProjectName, getEnvironment, getCostLevel, getCdkDefaultAccount, getCdkDefaultRegion, validateCostLevel } from '../lib/config/env';
import { STACK_TYPES, createStackName, createDefaultTags } from '../lib/config/constants';

const app = new cdk.App();
const projectName = getProjectName();

// 環境変数またはコンテキストから環境を取得（デフォルトはdev）
const environment = getEnvironment(app);
const costLevel = getCostLevel(app);
const stackName = createStackName(projectName, environment, STACK_TYPES.NETWORK);

// バリデーション
validateCostLevel(costLevel);

console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Stack Name: ${stackName}`);

try {
  // NetworkStackを作成
  new NetworkStack(app, stackName, {
    projectName,
    costLevel: costLevel as 'minimal' | 'standard' | 'high-availability',
    environment: environment,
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
    tags: createDefaultTags(projectName, environment, STACK_TYPES.NETWORK, costLevel)
  });

  console.log(`Successfully created ${stackName} with cost level: ${costLevel}`);
} catch (error) {
  console.error('Failed to create NetworkStack:', (error as Error).message);
  process.exit(1);
} 