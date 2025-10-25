#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { NetworkStack } from 'automation-deploy-template-iac';

const app = new cdk.App();

// Get context parameters
const environment = app.node.tryGetContext('environment') || 'dev';
const costLevel = app.node.tryGetContext('costLevel') || 'standard';
const projectName = app.node.tryGetContext('projectName') || 'test-lib';

console.log('=== Deploying Network Stack from NPM Package ===');
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Project Name: ${projectName}`);

// Create Network Stack using the published npm package
new NetworkStack(app, `${projectName}-${environment}-NetworkStack-Test`, {
  environment,
  costLevel: costLevel as 'minimal' | 'standard' | 'high-availability',
  projectName,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  tags: {
    Environment: environment,
    Project: projectName,
    ManagedBy: 'CDK',
    Source: 'NPM-Package-Test'
  }
});

app.synth();

