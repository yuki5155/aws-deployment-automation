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

// プロジェクト名を環境変数またはpackage.jsonから取得
function getProjectName(): string {
  // 環境変数から取得を優先
  if (process.env.PROJECT_NAME) {
    return process.env.PROJECT_NAME;
  }
  
  // フォールバック: package.jsonから取得
  try {
    const packageJsonPath = path.join(__dirname, '..', 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    // package.jsonの名前から'-iac'を除去してプロジェクト名を取得
    return packageJson.name.replace('-iac', '');
  } catch (error) {
    console.warn('Could not read project name from package.json, using default');
    return 'automation-deploy-template';
  }
}

const app = new cdk.App();
const projectName = getProjectName();

// Context から設定を取得
const environment = app.node.tryGetContext('environment') || process.env.ENVIRONMENT || 'dev';
const costLevel = app.node.tryGetContext('costLevel') || process.env.COST_LEVEL || 'standard';
const domainName = app.node.tryGetContext('domainName') || process.env.DOMAIN_NAME;
const containerPort = (() => {
  const contextPort = app.node.tryGetContext('containerPort');
  if (contextPort !== undefined) {
    return typeof contextPort === 'number' ? contextPort : parseInt(contextPort.toString());
  }
  return process.env.CONTAINER_PORT ? parseInt(process.env.CONTAINER_PORT) : 8000;
})();
const imageTag = process.env.IMAGE_TAG || 'latest';
const cpu = process.env.CPU ? parseInt(process.env.CPU) : 256;
const memory = process.env.MEMORY ? parseInt(process.env.MEMORY) : 512;
const desiredCount = process.env.DESIRED_COUNT ? parseInt(process.env.DESIRED_COUNT) : 1;

const stackName = `${projectName}-${environment}-BackendStack`;

// バリデーション
const validCostLevels = ['minimal', 'standard', 'high-availability'];
if (!validCostLevels.includes(costLevel)) {
  throw new Error(`Invalid costLevel: ${costLevel}. Valid options are: ${validCostLevels.join(', ')}`);
}

console.log('=========================');
console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Stack Name: ${stackName}`);
console.log(`Domain Name: ${domainName}`);
console.log(`Image Tag: ${imageTag}`);
console.log(`Container Port: ${containerPort}`);
console.log(`CPU: ${cpu}`);
console.log(`Memory: ${memory}`);
console.log(`Desired Count: ${desiredCount}`);

// より確実なモジュール読み込み
function loadBackendStack() {
  // working directoryが正しく設定されているはずなので、相対パスを優先
  const possiblePaths = [
    './lib/backend-stack',
    path.resolve('lib', 'backend-stack'),
    path.join(__dirname, '..', 'lib', 'backend-stack'),
  ];

  for (const backendStackPath of possiblePaths) {
    console.log(`Trying to load: ${backendStackPath}`);
    
    try {
      // ファイルの存在確認
      const jsPath = backendStackPath.endsWith('.js') ? backendStackPath : `${backendStackPath}.js`;
      const resolvedPath = path.resolve(jsPath);
      
      if (fs.existsSync(resolvedPath)) {
        console.log(`Found file: ${resolvedPath}`);
        const { BackendStack } = require(backendStackPath);
        return BackendStack;
      } else {
        console.log(`File not found: ${resolvedPath}`);
      }
    } catch (error) {
      console.log(`Error loading ${backendStackPath}:`, error.message);
    }
  }

  throw new Error('BackendStack module could not be loaded from any expected path');
}

try {
  const BackendStack = loadBackendStack();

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
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },

    /* Uncomment the next line if you know exactly what Account and Region you
     * want to deploy the stack to. */
    // env: { account: '123456789012', region: 'us-east-1' },

    /* For more information, see https://docs.aws.amazon.com/cdk/latest/guide/environments.html */
    tags: {
      Project: projectName,
      Environment: environment,
      StackType: 'Backend',
      CostLevel: costLevel
    }
  });

  console.log(`Successfully created ${stackName} with cost level: ${costLevel}`);
} catch (error) {
  console.error('Failed to create BackendStack:', error.message);
  process.exit(1);
} 