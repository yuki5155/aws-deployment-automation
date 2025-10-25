# IaC Library Test

This directory demonstrates and tests the published `automation-deploy-template-iac` npm package.

## Purpose

- Tests that the NetworkStack can be deployed using the published npm library
- Serves as a working example for users of the npm package
- Validates the package exports are correct and functional

## What This Tests

✅ NPM package installation  
✅ NetworkStack import from the published package  
✅ CDK synthesis with the imported stack  
✅ CloudFormation deployment to AWS  

## Setup

```bash
cd iac-lib-test
npm install
```

This will install:
- `automation-deploy-template-iac` - The published infrastructure package
- `aws-cdk-lib` - AWS CDK library
- `constructs` - CDK constructs library
- Development dependencies for TypeScript

## Test Locally

### 1. Synthesize CloudFormation Template

```bash
npx cdk synth --context environment=dev --context projectName=test-lib --context costLevel=minimal
```

This generates CloudFormation templates without deploying.

### 2. Deploy to AWS

**Prerequisites:**
- AWS credentials configured (`aws configure`)
- Sufficient AWS permissions to create VPC resources

```bash
npx cdk deploy \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal \
  --require-approval never
```

**Context Parameters:**
- `environment`: dev, stg, or prod
- `projectName`: Name prefix for resources
- `costLevel`: minimal, standard, or high-availability

### 3. View Stack Outputs

```bash
aws cloudformation describe-stacks \
  --stack-name test-lib-dev-NetworkStack-Test \
  --query 'Stacks[0].Outputs' \
  --output table
```

## Cleanup

```bash
npx cdk destroy \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal \
  --force
```

## GitHub Actions

The test deployment is automated via GitHub Actions workflow: `.github/workflows/test-network-stack.yml`

**To run the workflow:**
1. Go to **Actions** tab in GitHub
2. Select **"Test Network Stack (NPM Package)"**
3. Click **"Run workflow"**
4. Select parameters:
   - Environment: dev/stg/prod
   - Cost level: minimal/standard/high-availability
   - Action: deploy/destroy/synth

## Project Structure

```
iac-lib-test/
├── bin/
│   └── test-network.ts    # CDK app entry point
├── node_modules/          # Dependencies (after npm install)
├── cdk.out/              # Generated CloudFormation (after synth)
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
├── cdk.json             # CDK configuration
└── README.md            # This file
```

## Using This as a Template

To create your own project using the npm package:

1. Copy this directory structure
2. Update `bin/test-network.ts` with your stack configuration
3. Modify `projectName` and other context parameters
4. Run `npm install`
5. Deploy with `npx cdk deploy`

## Troubleshooting

### Module not found errors
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### AWS credential errors
```bash
# Check AWS credentials
aws sts get-caller-identity

# Configure AWS credentials if needed
aws configure
```

### CDK version mismatch
Ensure `aws-cdk-lib` version matches the version used by `automation-deploy-template-iac` package.

