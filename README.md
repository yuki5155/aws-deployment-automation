This is a project for developers who are lazy to manage the infrastructure of AWS.

## Overview

This template provides a complete automation solution for deploying full-stack applications to AWS using Infrastructure as Code (IaC). It includes a FastAPI backend, Vue.js frontend, and AWS CDK infrastructure definitions.

## Project Structure

```
automation-deploy-template/
├── backend/           # FastAPI backend application
├── frontend/          # Vue.js frontend application
├── iac/              # AWS CDK infrastructure as code
├── Dockerfile        # Root Docker configuration
└── README.md         # This file
```

### Backend
- **Framework:** FastAPI (Python)
- **Database:** PostgreSQL with migration scripts
- **Features:**
  - CORS configuration
  - Database migrations
  - User management scripts
  - Docker support (dev & prod)

### Frontend
- **Framework:** Vue.js 3 with TypeScript
- **Build Tool:** Vite
- **Features:**
  - Modern UI components
  - Router integration
  - CORS testing component
  - Responsive design

### Infrastructure (IaC)
- **Tool:** AWS CDK (TypeScript)
- **Stacks:**
  - Network Stack (VPC, subnets, security groups)
  - Database Stack (RDS PostgreSQL)
  - Backend Stack (ECS Fargate, ECR)
  - Frontend Stack (S3, CloudFront)
- **NPM Package:** Published as `automation-deploy-template-iac` for reuse

## Using the NPM Package

The infrastructure components are published as an npm package, allowing you to use them in your own projects without cloning this repository.

### Installation

```bash
npm install automation-deploy-template-iac
```

### Usage Example

Create a CDK app using the published stacks:

```typescript
#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { NetworkStack } from 'automation-deploy-template-iac';

const app = new cdk.App();

new NetworkStack(app, 'MyNetworkStack', {
  environment: 'prod',
  costLevel: 'standard',
  projectName: 'my-project',
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  }
});

app.synth();
```

### Available Exports

The package exports:

**Main CDK Stacks:**
- `NetworkStack` - VPC, subnets, security groups, VPC endpoints
- `DatabaseStack` - RDS Aurora Serverless PostgreSQL
- `BackendStack` - ECS Fargate, ECR, ALB, task definitions
- `FrontendStack` - S3, CloudFront, Route53
- `SecretsStack` - AWS Secrets Manager for custom secrets

**Utility Functions:**
- CORS utilities: `getCorsEnvironmentConfig()`, `buildCorsDomainsForEnvironment()`
- Domain utilities: `extractRootDomain()`
- Frontend utilities: `generateFrontendEnvironmentVariables()`, `generateEnvironmentDescription()`
- CloudFormation SDK: `CloudformationSdkUtils`

**Configuration & Constants:**
- Stack types, resource naming functions
- Environment configuration
- IAM policy defaults

**RDS Operations:**
- `RdsRequests` - Helper for RDS database operations

**Custom Container Configuration:**
- `ContainerConfigRequests` - Configure custom environment variables
- `CustomSecretsRequests` - Configure custom secrets from AWS Secrets Manager
- Supports automatic secret discovery
- Merge or override default configurations

### Example Project Structure

```bash
my-project/
├── bin/
│   └── app.ts          # CDK app entry point
├── package.json
├── tsconfig.json
└── cdk.json
```

**package.json:**
```json
{
  "dependencies": {
    "automation-deploy-template-iac": "^0.1.2",
    "aws-cdk-lib": "^2.150.0",
    "constructs": "^10.0.0"
  }
}
```

### Deployment

```bash
npm install
npx cdk synth
npx cdk deploy
```

See the `iac-lib-test/` directory for a complete working example.

## Quick Start

### Prerequisites
- Node.js (v18+)
- Python (v3.9+)
- Docker & Docker Compose
- AWS CLI configured
- AWS CDK CLI

### Local Development

#### Backend
```bash
cd backend
pip install -r requirements.txt
docker-compose up  # Starts PostgreSQL
python scripts/migrate.py  # Run migrations
uvicorn app.main:app --reload
```

#### Frontend
```bash
cd frontend/vue-app
npm install
npm run dev
```

### AWS Deployment

#### Setup for GitHub Actions

1. **Deploy CloudFormation Stack for GitHub OIDC**
   ```bash
   aws cloudformation create-stack \
     --stack-name github-actions-automation-deploy \
     --template-body file://iac/cloudformation/github-actions-role.yaml \
     --parameters \
       ParameterKey=GitHubOrganization,ParameterValue=YOUR_GITHUB_USERNAME \
       ParameterKey=GitHubRepository,ParameterValue=automation-deploy-template \
       ParameterKey=AllowedBranches,ParameterValue=main \
       ParameterKey=RoleName,ParameterValue=GitHubActionsRole-AutomationDeploy \
       ParameterKey=CreateOIDCProvider,ParameterValue=true \
     --capabilities CAPABILITY_NAMED_IAM
   ```

2. **Get the Role ARN**
   ```bash
   aws cloudformation describe-stacks \
     --stack-name github-actions-automation-deploy \
     --query 'Stacks[0].Outputs[?OutputKey==`RoleArn`].OutputValue' \
     --output text
   ```

3. **Add GitHub Secrets**
   
   Go to your repository's `Settings > Secrets and variables > Actions` and add:
   
   - `AWS_ROLE_TO_ASSUME`: The Role ARN from step 2
   - `AWS_REGION`: Your AWS region (e.g., `ap-northeast-1`)
   - `ROOT_DOMAIN`: Your root domain (e.g., `yourdomain.com`)
   - `PROJECT_NAME`: Your project name (used for resource naming)

4. **Deploy via GitHub Actions**
   
   Push your code to the configured branch (e.g., `main`) and GitHub Actions workflows will automatically deploy your infrastructure to AWS.


## Custom Secrets and Environment Variables

The CDK library supports adding custom secrets and environment variables to your ECS containers.

### 📚 Documentation

- **[Custom Container Configuration Guide](iac/CUSTOM_CONTAINER_CONFIG_GUIDE.md)** - Complete guide with examples
- **[Architecture Compliance Summary](iac/ARCHITECTURE_COMPLIANCE_SUMMARY.md)** - Technical architecture details

### ✨ Key Features

- ✅ **Automatic Secret Discovery** - No command line arguments needed
- ✅ **Multiple Secrets Support** - Load from 2, 3, or more AWS Secrets Manager entries
- ✅ **Environment Variables** - Add custom environment variables
- ✅ **Merge or Override** - Supplement defaults or replace them entirely
- ✅ **Type Safe** - Full TypeScript support

### 🚀 Quick Start

1. **Deploy SecretsStack** (creates test secrets automatically):
   ```bash
   cdk deploy MyProject-dev-Secrets
   ```

2. **Deploy BackendStack** (auto-discovers secrets):
   ```bash
   cdk deploy MyProject-dev-BackendStack
   ```

That's it! Secrets are automatically discovered and loaded.

### 📝 Example: Custom Secrets

```typescript
import { CustomSecretsRequests, ContainerConfigRequests } from 'automation-deploy-template-iac';

// Define secrets to load (adapter handles the actual loading)
const customSecretsRequests = CustomSecretsRequests.buildFromMultiple([
  {
    secretName: 'myapp-dev-api-keys',
    keyMappings: [
      { envVarName: 'STRIPE_API_KEY', secretKey: 'stripe-api-key' },
      { envVarName: 'SENDGRID_API_KEY', secretKey: 'sendgrid-api-key' },
    ]
  },
  {
    secretName: 'myapp-dev-third-party',
    keyMappings: [
      { envVarName: 'TWILIO_TOKEN', secretKey: 'twilio-auth-token' },
    ]
  }
]);

// Add custom environment variables
const containerConfigRequests = ContainerConfigRequests.build(
  {
    LOG_LEVEL: 'debug',
    FEATURE_FLAG_ENABLED: 'true',
  },
  customSecretsRequests
);

// Use in BackendStack
new BackendStack(app, 'MyBackendStack', {
  projectName: 'myapp',
  environment: 'dev',
  containerConfigRequests, // Add your custom config
  // ... other props
});
```

See the [full guide](iac/CUSTOM_CONTAINER_CONFIG_GUIDE.md) for more examples and advanced usage.

## Database Management

The project includes several utility scripts:
- `add_user.py` - Add individual users
- `batch_add_users.py` - Add multiple users
- `migrate.py` - Run database migrations
- `test_migration.py` - Test migrations


## Cleanup

### Delete Backend Stack

To remove the backend stack, delete it manually using AWS CLI:

```bash
aws cloudformation delete-stack --stack-name YOUR_PROJECT_NAME-ENVIRONMENT-BackendStack
```

## NPM Package

The infrastructure code is published on npm:

- **Package Name:** `automation-deploy-template-iac`
- **NPM Registry:** https://www.npmjs.com/package/automation-deploy-template-iac
- **Latest Version:** Check npm for the latest version
- **Installation:** `npm install automation-deploy-template-iac`

### Publishing Updates

To publish a new version of the infrastructure package:

1. Update code in `iac/` directory
2. Run GitHub Actions workflow: **"Publish to NPM"**
3. Select version bump type (patch/minor/major)
4. The workflow will build, test, and publish automatically

Or manually:
```bash
cd iac
npm run build
npm version patch
npm publish
```

## Contributing

This is a template project. Feel free to fork and customize for your needs.

If you want to contribute to the npm package, please:
1. Make changes in the `iac/` directory
2. Test using the `iac-lib-test/` example project
3. Submit a pull request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For issues and questions, please refer to the relevant documentation guides listed above.

### Documentation

**General Guides:**
- [NPM Package](https://www.npmjs.com/package/automation-deploy-template-iac)
- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)

**Deployment Guides:**
- [Backend Migration Guide](backend/MIGRATION_GUIDE.md)
- [Frontend Deployment Guide](iac/FRONTEND_DEPLOYMENT_README.md)
- [Database Deployment Guide](iac/DATABASE_DEPLOYMENT_README.md)

**Configuration Guides:**
- [Custom Container Configuration Guide](iac/CUSTOM_CONTAINER_CONFIG_GUIDE.md) ⭐ **How to add secrets & env vars**
- [Architecture Compliance Summary](iac/ARCHITECTURE_COMPLIANCE_SUMMARY.md)
