#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import * as fs from 'fs';

// まず適切なworking directoryに移動
const currentDir = process.cwd();
const expectedIacDir = path.resolve(__dirname, '..');

console.log('Initial working directory:', currentDir);
console.log('Expected iac directory:', expectedIacDir);

// iacディレクトリに移動（bin/からiac/へ）
if (currentDir !== expectedIacDir) {
  console.log(`Changing working directory to: ${expectedIacDir}`);
  process.chdir(expectedIacDir);
  console.log('New working directory:', process.cwd());
}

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

console.log('=========================');
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Stack Name: ${stackName}`);

// より確実なモジュール読み込み
function loadNetworkStack() {
  // working directoryが正しく設定されているはずなので、相対パスを優先
  const possiblePaths = [
    './lib/network-stack',
    path.resolve('lib', 'network-stack'),
    path.join(__dirname, '..', 'lib', 'network-stack'),
    path.resolve(__dirname, '..', 'lib', 'network-stack'),
    // distディレクトリからも直接読み込みを試す
    './dist/lib/network-stack',
    path.resolve('dist', 'lib', 'network-stack'),
    path.join(__dirname, '..', 'dist', 'lib', 'network-stack'),
  ];

  for (const networkStackPath of possiblePaths) {
    console.log(`Trying to load: ${networkStackPath}`);
    
    try {
      // まず require.resolve を使って確実にパスを解決
      const jsPath = networkStackPath.endsWith('.js') ? networkStackPath : `${networkStackPath}.js`;
      const resolvedPath = path.resolve(jsPath);
      
      if (fs.existsSync(resolvedPath)) {
        console.log(`Found file: ${resolvedPath}`);
        // 確実に絶対パスでrequire
        const { NetworkStack } = require(resolvedPath);
        return NetworkStack;
      } else {
        console.log(`File not found: ${resolvedPath}`);
      }
    } catch (error) {
      console.log(`Error loading ${networkStackPath}:`, (error as Error).message);
    }
  }

  // 最後の手段: 絶対パスで直接読み込み
  try {
    const absolutePath = path.join(__dirname, '..', 'lib', 'network-stack.js');
    console.log(`Final attempt with absolute path: ${absolutePath}`);
    if (fs.existsSync(absolutePath)) {
      const { NetworkStack } = require(absolutePath);
      return NetworkStack;
    }
  } catch (error) {
    console.log(`Final attempt failed:`, (error as Error).message);
  }

  // 最後の最後: distディレクトリから直接読み込み
  try {
    const distPath = path.join(__dirname, '..', 'dist', 'lib', 'network-stack.js');
    console.log(`Final attempt with dist path: ${distPath}`);
    if (fs.existsSync(distPath)) {
      const { NetworkStack } = require(distPath);
      return NetworkStack;
    }
  } catch (error) {
    console.log(`Dist attempt failed:`, (error as Error).message);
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