#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import { BackendStack } from '../lib/backend-stack';
import { getProjectName, getEnvironment, getCostLevel, getRootDomain, getBackendDomain, getContainerPort, getImageTag, getCpu, getMemory, getDesiredCount, getCdkDefaultAccount, getCdkDefaultRegion, validateCostLevel } from '../lib/config/env';
import { STACK_TYPES, createStackName, createDefaultTags } from '../lib/config/constants';

const app = new cdk.App();
const projectName = getProjectName();

// Context から設定を取得
const environment = getEnvironment(app, 'dev');
const costLevel = getCostLevel(app);
const rootDomain = getRootDomain(app);
const domainName = rootDomain ? getBackendDomain(rootDomain, environment) : undefined;
const containerPort = getContainerPort(app);
const imageTag = getImageTag();
const cpu = getCpu();
const memory = getMemory();
const desiredCount = getDesiredCount();

const stackName = createStackName(projectName, environment, STACK_TYPES.BACKEND);

// バリデーション
validateCostLevel(costLevel);

console.log('=========================');
console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Stack Name: ${stackName}`);
console.log(`Root Domain: ${rootDomain || 'Not specified'}`);
console.log(`Backend Domain: ${domainName || 'Not specified (no SSL configuration)'}`);
console.log(`Image Tag: ${imageTag}`);
console.log(`Container Port: ${containerPort}`);
console.log(`CPU: ${cpu}`);
console.log(`Memory: ${memory}`);
console.log(`Desired Count: ${desiredCount}`);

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
    tags: createDefaultTags(projectName, environment, STACK_TYPES.BACKEND, costLevel)
  });

  console.log(`Successfully created ${stackName} with cost level: ${costLevel}`);
} catch (error) {
  console.error('Failed to create BackendStack:', error.message);
  process.exit(1);
} 