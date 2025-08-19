#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import * as fs from 'fs';
import { FrontendStack } from '../lib/frontend-stack';

const app = new cdk.App();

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

const projectName = getProjectName();

// Context から設定を取得
const environment = app.node.tryGetContext('environment') || process.env.ENVIRONMENT || 'stg';
const costLevel = app.node.tryGetContext('costLevel') || process.env.COST_LEVEL || 'standard';
const domainName = app.node.tryGetContext('domainName') || process.env.FRONTEND_DOMAIN_NAME;

const stackName = `${projectName}-${environment}-FrontendStack`;

// バリデーション
const validCostLevels = ['minimal', 'standard', 'high-availability'];
if (!validCostLevels.includes(costLevel)) {
  throw new Error(`Invalid COST_LEVEL: ${costLevel}. Valid options are: ${validCostLevels.join(', ')}`);
}

console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Domain Name: ${domainName || 'Not specified (CloudFront default domain will be used)'}`);

// 自動検出またはデフォルトドメインの決定
let autoDetectionMethod: string = 'none';

if (domainName) {
  autoDetectionMethod = 'auto-detect';
  console.log('🔍 Auto-detection enabled for certificate and hosted zone');
  console.log('⚠️ Certificate ARN and Hosted Zone ID will be auto-detected at deployment time');
  console.log('⚠️ If auto-detection fails, the deployment will use CloudFront default domain');
} else {
  autoDetectionMethod = 'default-domain';
  console.log('ℹ️ No domain specified, using CloudFront default domain');
}

// スタック作成
const frontendStack = new FrontendStack(app, stackName, {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'ap-northeast-1',
  },
  projectName,
  environment,
  costLevel: costLevel as 'minimal' | 'standard' | 'high-availability',
  domainName: domainName,
  autoDetectResources: !!domainName, // ドメイン名が指定されている場合は自動検出
  description: `${projectName} Frontend stack for ${environment} environment (${costLevel} cost level) - ${autoDetectionMethod}`,
});

// スタック依存関係のメタデータ
frontendStack.addMetadata('DependsOn', ['NetworkStack']);
frontendStack.addMetadata('StackType', 'Frontend');
frontendStack.addMetadata('Project', projectName);
frontendStack.addMetadata('CostLevel', costLevel);
frontendStack.addMetadata('DomainSetupMethod', autoDetectionMethod);
frontendStack.addMetadata('AutoDetectionEnabled', !!domainName);

app.synth(); 