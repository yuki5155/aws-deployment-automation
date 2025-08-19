#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { NetworkStack } from '../lib/network-stack';

// プロジェクト名を環境変数から取得
function getProjectName(): string {
  const projectName = process.env.PROJECT_NAME;
  if (!projectName) {
    throw new Error('PROJECT_NAME environment variable is required');
  }
  return projectName;
}

const app = new cdk.App();
const projectName = getProjectName();

// 環境変数またはコンテキストから環境を取得（デフォルトはdev）
const environment = app.node.tryGetContext('environment') || process.env.ENVIRONMENT || 'dev';
const costLevel = app.node.tryGetContext('costLevel') || process.env.COST_LEVEL || 'standard';
const stackName = `${projectName}-${environment}-NetworkStack`;

// バリデーション
const validCostLevels = ['minimal', 'standard', 'high-availability'];
if (!validCostLevels.includes(costLevel)) {
  throw new Error(`Invalid costLevel: ${costLevel}. Valid options are: ${validCostLevels.join(', ')}`);
}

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
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },

    /* Uncomment the next line if you know exactly what Account and Region you
     * want to deploy the stack to. */
    // env: { account: '123456789012', region: 'us-east-1' },

    /* For more information, see https://docs.aws.amazon.com/cdk/latest/guide/environments.html */
    tags: {
      Project: projectName,
      Environment: environment,
      StackType: 'Network',
      CostLevel: costLevel
    }
  });

  console.log(`Successfully created ${stackName} with cost level: ${costLevel}`);
} catch (error) {
  console.error('Failed to create NetworkStack:', (error as Error).message);
  process.exit(1);
} 