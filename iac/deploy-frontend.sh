#!/bin/bash

# フロントエンドデプロイスクリプト（完全自動化）
# Usage: ./deploy-frontend.sh [environment] [action] [cost-level]
# Example: ./deploy-frontend.sh dev deploy standard
#
# 🚀 完全自動化機能:
# - Route53ホストゾーンの自動検索・取得
# - SSL証明書の自動作成（us-east-1）
# - DNS検証による証明書の自動検証
# - CloudFrontとRoute53の自動設定
# - 既存リソース競合の自動解決
#
# 必要な環境変数:
# - AWS_REGION: 必須
# - ROOT_DOMAIN: オプション（指定すると環境ごとのドメインが自動生成され、SSL/DNS設定が行われる）

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to cleanup existing failed stack
cleanup_failed_stack() {
    local stack_name="$1"
    print_status "Checking for existing failed stack: ${stack_name}"
    
    # Check stack status
    local stack_status
    stack_status=$(aws cloudformation describe-stacks --stack-name "${stack_name}" --query 'Stacks[0].StackStatus' --output text 2>/dev/null || echo "DOES_NOT_EXIST")
    
    if [[ "${stack_status}" == "ROLLBACK_COMPLETE" || "${stack_status}" == "CREATE_FAILED" ]]; then
        print_warning "Found failed stack in status: ${stack_status}"
        print_status "Deleting failed stack: ${stack_name}"
        
        aws cloudformation delete-stack --stack-name "${stack_name}"
        
        print_status "Waiting for stack deletion to complete..."
        aws cloudformation wait stack-delete-complete --stack-name "${stack_name}" || {
            print_warning "Stack deletion wait failed, but continuing..."
        }
        
        print_success "Failed stack cleaned up successfully"
    elif [[ "${stack_status}" != "DOES_NOT_EXIST" ]]; then
        print_status "Existing stack found in status: ${stack_status}"
    fi
}

# Default values
ENVIRONMENT=${1:-"dev"}
ACTION=${2:-"deploy"}
COST_LEVEL=${3:-"standard"}

# Validate inputs
VALID_ENVIRONMENTS=("dev" "stg" "prod")
VALID_ACTIONS=("plan" "diff" "deploy" "destroy" "cleanup")
VALID_COST_LEVELS=("minimal" "standard" "high-availability")

if [[ ! " ${VALID_ENVIRONMENTS[@]} " =~ " ${ENVIRONMENT} " ]]; then
    print_error "Invalid environment: ${ENVIRONMENT}"
    print_error "Valid environments: ${VALID_ENVIRONMENTS[*]}"
    exit 1
fi

if [[ ! " ${VALID_ACTIONS[@]} " =~ " ${ACTION} " ]]; then
    print_error "Invalid action: ${ACTION}"
    print_error "Valid actions: ${VALID_ACTIONS[*]}"
    exit 1
fi

if [[ ! " ${VALID_COST_LEVELS[@]} " =~ " ${COST_LEVEL} " ]]; then
    print_error "Invalid cost level: ${COST_LEVEL}"
    print_error "Valid cost levels: ${VALID_COST_LEVELS[*]}"
    exit 1
fi

STACK_NAME="${ENVIRONMENT}-FrontendStack"

print_status "Frontend Deployment Script"
print_status "Environment: ${ENVIRONMENT}"
print_status "Action: ${ACTION}"
print_status "Cost Level: ${COST_LEVEL}"
print_status "Stack Name: ${STACK_NAME}"
echo

# Check if required environment variables are set
REQUIRED_ENV_VARS=(
    "AWS_REGION"
)

for var in "${REQUIRED_ENV_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        print_warning "${var} is not set"
    else
        print_status "${var}: ${!var}"
    fi
done

# Optional environment variables
OPTIONAL_ENV_VARS=(
    "ROOT_DOMAIN"
)

for var in "${OPTIONAL_ENV_VARS[@]}"; do
    if [ -n "${!var}" ]; then
        print_status "${var}: ${!var}"
    else
        print_status "${var}: Not specified (will use CloudFront default domain)"
    fi
done

echo

# Set environment variables for CDK
export ENVIRONMENT=${ENVIRONMENT}
export COST_LEVEL=${COST_LEVEL}

# Change to iac directory
cd "$(dirname "$0")"
if [ ! -f "package.json" ]; then
    print_error "package.json not found. Please run this script from the iac directory."
    exit 1
fi

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    print_status "Installing CDK dependencies..."
    npm install
fi

# Build CDK project
print_status "Building CDK project..."
npm run build

# CDK Bootstrap check
print_status "Checking CDK bootstrap status..."
if ! npx cdk bootstrap --app "node bin/frontend.js" 2>/dev/null; then
    print_warning "CDK bootstrap might be needed, but continuing..."
fi

# Execute CDK command based on action
case ${ACTION} in
    "cleanup")
        print_status "Cleaning up failed stack..."
        cleanup_failed_stack "${STACK_NAME}"
        print_success "Cleanup completed"
        ;;
    "plan"|"diff")
        print_status "Running CDK diff..."
        npx cdk diff --app "node bin/frontend.js" || true
        ;;
    "deploy")
        # Cleanup any failed stacks first
        cleanup_failed_stack "${STACK_NAME}"
        
        print_status "Deploying frontend infrastructure..."
        
        # Deploy infrastructure
        OUTPUTS_FILE="frontend-outputs-${ENVIRONMENT}.json"
        npx cdk deploy --app "node bin/frontend.js" \
            --require-approval never \
            --outputs-file "${OUTPUTS_FILE}"
        
        if [ -f "${OUTPUTS_FILE}" ]; then
            print_success "Infrastructure deployed successfully!"
            
            # Extract outputs
            BUCKET_NAME=$(jq -r '.[] | .BucketName // empty' "${OUTPUTS_FILE}" | head -1)
            DISTRIBUTION_ID=$(jq -r '.[] | .DistributionId // empty' "${OUTPUTS_FILE}" | head -1)
            FRONTEND_URL=$(jq -r '.[] | .FrontendUrl // empty' "${OUTPUTS_FILE}" | head -1)
            
            print_status "Infrastructure Details:"
            echo "  🪣 S3 Bucket: ${BUCKET_NAME}"
            echo "  🚀 CloudFront Distribution: ${DISTRIBUTION_ID}"
            echo "  🌐 Frontend URL: ${FRONTEND_URL}"
            echo
            
            # Build and deploy frontend application
            print_status "Building frontend application..."
            cd ../frontend
            
            # Check if this is a Vue.js project with vue-app directory
            if [ -d "vue-app" ]; then
                cd vue-app
                print_status "Found Vue.js project in vue-app directory"
            fi
            
            # Clean install dependencies to avoid version conflicts
            print_status "Installing frontend dependencies..."
            if [ -d "node_modules" ]; then
                print_status "Cleaning existing node_modules..."
                rm -rf node_modules
            fi
            if [ -f "package-lock.json" ]; then
                print_status "Cleaning package-lock.json..."
                rm -f package-lock.json
            fi
            npm install
            
            print_status "Building application..."
            if ! npm run build; then
                print_error "Frontend build failed. Trying with legacy build..."
                # Try with legacy build options if available
                if ! npm run build-only; then
                    print_error "Frontend build failed completely"
                    exit 1
                fi
            fi
            
            # Determine the dist directory location
            DIST_DIR=""
            if [ -d "dist" ]; then
                DIST_DIR="dist"
            elif [ -d "../dist" ] && [ -d "vue-app" ]; then
                DIST_DIR="../dist"
            else
                print_error "Could not find dist directory after build"
                exit 1
            fi
            
            if [ -d "${DIST_DIR}" ]; then
                print_status "Deploying assets to S3..."
                cd ../iac
                
                # Deploy static assets
                aws s3 sync ../frontend/${DIST_DIR}/ "s3://${BUCKET_NAME}/" --delete \
                    --cache-control "public, max-age=31536000" \
                    --exclude "*.html" \
                    --exclude "*.json"
                
                # Deploy HTML files with shorter cache
                aws s3 sync ../frontend/${DIST_DIR}/ "s3://${BUCKET_NAME}/" \
                    --cache-control "public, max-age=300" \
                    --exclude "*" \
                    --include "*.html" \
                    --include "*.json"
                
                print_status "Invalidating CloudFront cache..."
                aws cloudfront create-invalidation \
                    --distribution-id "${DISTRIBUTION_ID}" \
                    --paths "/*" \
                    --query 'Invalidation.Id' \
                    --output text
                
                print_success "Frontend deployment completed successfully!"
                print_success "🌐 Your application is available at: ${FRONTEND_URL}"
            else
                print_error "Frontend build failed - dist directory not found"
                exit 1
            fi
        else
            print_error "CDK outputs file not found"
            exit 1
        fi
        ;;
    "destroy")
        print_warning "Destroying frontend infrastructure..."
        read -p "Are you sure you want to destroy the ${ENVIRONMENT} frontend infrastructure? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            npx cdk destroy --app "node bin/frontend.js" --force
            print_success "Frontend infrastructure destroyed"
        else
            print_status "Destruction cancelled"
        fi
        ;;
esac

print_success "Script completed successfully!" 