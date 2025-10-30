# IaC Library Test

This directory demonstrates and tests the published `automation-deploy-template-iac` npm package.

## Purpose

- Tests that all stacks can be deployed using the published npm library
- Serves as a working example for users of the npm package
- Validates the package exports are correct and functional

## What This Tests

✅ NPM package installation  
✅ All Stack imports from the published package (Network, Database, Backend, Frontend)  
✅ Helper function imports (getEnvironment, getCostLevel, createStackName, etc.)  
✅ CDK synthesis with the imported stacks  
✅ CloudFormation deployment to AWS  

## Initial Setup

### Prerequisites
- Node.js 18+ installed
- AWS CLI configured with credentials
- AWS account with appropriate permissions

### First Time Setup

1. **Clone the repository** (if not already done)
   ```bash
   git clone <repository-url>
   cd automation-deploy-template/iac-lib-test
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

   This will install:
   - `automation-deploy-template-iac` - The published infrastructure package
   - `aws-cdk-lib` - AWS CDK library
   - `constructs` - CDK constructs library
   - Development dependencies for TypeScript

3. **Verify AWS credentials**
   ```bash
   aws sts get-caller-identity
   ```

4. **Bootstrap CDK** (if not already done)
   ```bash
   npx cdk bootstrap
   ```

Now you're ready to deploy!

## Available Test Stacks

This test project includes tests for all four main stacks:

1. **Network Stack** (`bin/test-network.ts`)
2. **Database Stack** (`bin/test-database.ts`)
3. **Backend Stack** (`bin/test-backend.ts`)
4. **Frontend Stack** (`bin/test-frontend.ts`)

## Test Locally

### 1. Network Stack

```bash
# Synthesize
npx cdk synth --app 'npx ts-node --prefer-ts-exts bin/test-network.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal

# Deploy
npx cdk deploy --app 'npx ts-node --prefer-ts-exts bin/test-network.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal \
  --require-approval never
```

### 2. Database Stack

```bash
# Synthesize
npx cdk synth --app 'npx ts-node --prefer-ts-exts bin/test-database.ts' \
  --context environment=dev \
  --context projectName=test-lib

# Deploy
npx cdk deploy --app 'npx ts-node --prefer-ts-exts bin/test-database.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --require-approval never
```

### 3. Backend Stack

```bash
# Synthesize (requires Database Stack to be deployed first)
npx cdk synth --app 'npx ts-node --prefer-ts-exts bin/test-backend.ts' \
  --context environment=dev \
  --context projectName=test-lib

# Deploy
npx cdk deploy --app 'npx ts-node --prefer-ts-exts bin/test-backend.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --require-approval never

# Deploy with custom domain (optional)
npx cdk deploy --app 'npx ts-node --prefer-ts-exts bin/test-backend.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --context rootDomain=example.com \
  --require-approval never
```

### 4. Frontend Stack

```bash
# Synthesize
npx cdk synth --app 'npx ts-node --prefer-ts-exts bin/test-frontend.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal

# Deploy
npx cdk deploy --app 'npx ts-node --prefer-ts-exts bin/test-frontend.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal \
  --require-approval never

# Deploy with custom domain (optional)
npx cdk deploy --app 'npx ts-node --prefer-ts-exts bin/test-frontend.ts' \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal \
  --context rootDomain=example.com \
  --require-approval never
```

**Common Context Parameters:**
- `environment`: dev, stg, or prod
- `projectName`: Name prefix for resources
- `costLevel`: minimal, standard, or high-availability (Network & Frontend only)
- `rootDomain`: (Optional) Root domain for custom domain/SSL configuration (Backend & Frontend)

## Cleanup

```bash
npx cdk destroy \
  --context environment=dev \
  --context projectName=test-lib \
  --context costLevel=minimal \
  --force
```

## GitHub Actions

The test deployments are automated via GitHub Actions workflows:

- `.github/workflows/test-network-stack.yml` - Network Stack
- `.github/workflows/test-database-stack.yml` - Database Stack
- `.github/workflows/test-backend-stack.yml` - Backend Stack
- `.github/workflows/test-frontend-stack.yml` - Frontend Stack

**To run a workflow:**
1. Go to **Actions** tab in GitHub
2. Select the desired test workflow
3. Click **"Run workflow"**
4. Select parameters (varies by stack):
   - Environment: dev/stg/prod
   - Cost level: minimal/standard/high-availability (Network & Frontend)
   - Action: deploy/destroy/synth
5. Domain configuration is automatically used from GitHub Secrets (`ROOT_DOMAIN`)

**Deployment Order:**
1. Network Stack (first - creates VPC)
2. Database Stack (requires Network)
3. Backend Stack (requires Network & Database)
4. Frontend Stack (independent, but usually last)

## Project Structure

```
iac-lib-test/
├── bin/
│   ├── test-network.ts    # Network Stack test
│   ├── test-database.ts   # Database Stack test
│   ├── test-backend.ts    # Backend Stack test
│   └── test-frontend.ts   # Frontend Stack test
├── node_modules/          # Dependencies (after npm install)
├── cdk.out/              # Generated CloudFormation (after synth)
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
├── cdk.json             # CDK configuration (default: test-network.ts)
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

