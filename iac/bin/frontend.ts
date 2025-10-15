#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { FrontendStack } from '../lib/frontend-stack';
import { getProjectName, getEnvironment, getCostLevel, getCdkDefaultAccount, getCdkDefaultRegion, validateCostLevel } from '../lib/config/env';
import { getFrontendDomain } from '../lib/utils/domain-utils';
import { STACK_TYPES, createStackName } from '../lib/config/constants';

const app = new cdk.App();

const projectName = getProjectName();

// Context から設定を取得
const environment = getEnvironment(app, 'stg');
const costLevel = getCostLevel(app);
const rootDomain = app.node.tryGetContext('rootDomain') || process.env.ROOT_DOMAIN;
const domainName = rootDomain ? getFrontendDomain(rootDomain, environment) : undefined;

const stackName = createStackName(projectName, environment, STACK_TYPES.FRONTEND);

// バリデーション
validateCostLevel(costLevel);

console.log(`Project Name: ${projectName}`);
console.log(`Environment: ${environment}`);
console.log(`Cost Level: ${costLevel}`);
console.log(`Root Domain: ${rootDomain || 'Not specified'}`);
console.log(`Frontend Domain: ${domainName || 'Not specified (CloudFront default domain will be used)'}`);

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
    account: getCdkDefaultAccount(),
    region: getCdkDefaultRegion(),
  },
  crossRegionReferences: true, // us-east-1の証明書参照を許可
  projectName,
  environment,
  costLevel: costLevel as 'minimal' | 'standard' | 'high-availability',
  domainName: domainName,
  autoDetectResources: !!domainName, // ドメイン名が指定されている場合は自動検出
  description: `${projectName} Frontend stack for ${environment} environment (${costLevel} cost level) - ${autoDetectionMethod}`,
});

// スタック依存関係のメタデータ
frontendStack.addMetadata('DependsOn', [createStackName(projectName, environment, STACK_TYPES.NETWORK)]);
frontendStack.addMetadata('StackType', STACK_TYPES.FRONTEND);
frontendStack.addMetadata('Project', projectName);
frontendStack.addMetadata('CostLevel', costLevel);
frontendStack.addMetadata('DomainSetupMethod', autoDetectionMethod);
frontendStack.addMetadata('AutoDetectionEnabled', !!domainName);

app.synth(); 