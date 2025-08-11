#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import * as fs from 'fs';

const app = new cdk.App();

// 環境変数またはコンテキストから環境を取得（デフォルトはdev）
const environment = app.node.tryGetContext('environment') || process.env.ENVIRONMENT || 'dev';
const costLevel = app.node.tryGetContext('costLevel') || process.env.COST_LEVEL || 'standard';
const stackName = `${environment}-NetworkStack`;

// バリデーション
const validCostLevels = ['minimal', 'standard', 'high-availability'];
if (!validCostLevels.includes(costLevel)) {
  throw new Error(`Invalid costLevel: ${costLevel}. Valid options are: ${validCostLevels.join(', ')}`);
}

console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Stack Name: ${stackName}`);

// より確実なモジュール読み込み
function loadNetworkStack() {
  // まず現在のworking directoryから相対パスで試す
  const relativePath = './lib/network-stack';
  const absolutePath = path.resolve(process.cwd(), 'lib', 'network-stack');
  
  const possiblePaths = [
    relativePath,
    absolutePath,
    path.join(__dirname, '..', 'lib', 'network-stack'),
  ];

  console.log('Current working directory:', process.cwd());
  console.log('__dirname:', __dirname);

  for (const networkStackPath of possiblePaths) {
    console.log(`Trying to load: ${networkStackPath}`);
    
    try {
      // ファイルの存在確認
      const jsPath = networkStackPath.endsWith('.js') ? networkStackPath : `${networkStackPath}.js`;
      const resolvedPath = path.resolve(jsPath);
      
      if (fs.existsSync(resolvedPath)) {
        console.log(`Found file: ${resolvedPath}`);
        const { NetworkStack } = require(networkStackPath);
        return NetworkStack;
      } else {
        console.log(`File not found: ${resolvedPath}`);
      }
    } catch (error) {
      console.log(`Error loading ${networkStackPath}:`, error.message);
    }
  }

  throw new Error('NetworkStack module could not be loaded from any expected path');
}

try {
  const NetworkStack = loadNetworkStack();

  // NetworkStackを作成
  new NetworkStack(app, stackName, {
    costLevel: costLevel as 'minimal' | 'standard' | 'high-availability',
    environment: environment,
    /* If you don't specify 'env', this stack will be environment-agnostic.
     * Account/Region-dependent features and context lookups will not work,
     * but a single synthesized template can be deployed anywhere. */

    /* Uncomment the next line to specialize this stack for the AWS Account
     * and Region that are implied by the current CLI configuration. */
    // env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },

    /* Uncomment the next line if you know exactly what Account and Region you
     * want to deploy the stack to. */
    // env: { account: '123456789012', region: 'us-east-1' },

    /* For more information, see https://docs.aws.amazon.com/cdk/latest/guide/environments.html */
    tags: {
      Environment: environment,
      StackType: 'Network',
      CostLevel: costLevel
    }
  });

  console.log(`Successfully created ${stackName} with cost level: ${costLevel}`);
} catch (error) {
  console.error('Failed to create NetworkStack:', error.message);
  process.exit(1);
} 