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

// 複数のパスを試して確実にモジュールを読み込み
function loadNetworkStack() {
  const possiblePaths = [
    // GitHub Actions環境用 (dist/bin/network.jsから実行)
    path.join(__dirname, '..', 'lib', 'network-stack'),
    path.join(__dirname, '..', 'lib', 'network-stack.js'),
    // ローカル環境用 (bin/network.jsから実行)
    path.join(__dirname, '..', 'lib', 'network-stack'),
    path.join(__dirname, '..', 'lib', 'network-stack.js'),
    // 直接パス
    path.join(process.cwd(), 'lib', 'network-stack'),
    path.join(process.cwd(), 'lib', 'network-stack.js'),
    path.join(process.cwd(), 'dist', 'lib', 'network-stack'),
    path.join(process.cwd(), 'dist', 'lib', 'network-stack.js'),
  ];

  console.log('Current working directory:', process.cwd());
  console.log('__dirname:', __dirname);

  for (const networkStackPath of possiblePaths) {
    console.log(`Trying to load: ${networkStackPath}`);
    
    try {
      // ファイルの存在確認
      const jsPath = networkStackPath.endsWith('.js') ? networkStackPath : `${networkStackPath}.js`;
      if (fs.existsSync(jsPath)) {
        console.log(`Found file: ${jsPath}`);
        const { NetworkStack } = require(networkStackPath);
        return NetworkStack;
      } else {
        console.log(`File not found: ${jsPath}`);
      }
    } catch (error) {
      console.log(`Error loading ${networkStackPath}:`, (error as Error).message);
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
  console.error('Failed to create NetworkStack:', (error as Error).message);
  process.exit(1);
} 