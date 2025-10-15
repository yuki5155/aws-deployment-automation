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

## Contributing

This is a template project. Feel free to fork and customize for your needs.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For issues and questions, please refer to the relevant documentation guides listed above.
