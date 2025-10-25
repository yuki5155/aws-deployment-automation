# IaC Library Test

This directory tests the published `automation-deploy-template-iac` npm package.

## Purpose

Tests that the NetworkStack can be deployed using the published npm library.

## Setup

```bash
cd iac-lib-test
npm install
```

## Test Locally

Synthesize the CloudFormation template:
```bash
npx cdk synth --context environment=dev --context projectName=test-lib
```

## Deploy

```bash
npx cdk deploy --context environment=dev --context projectName=test-lib --require-approval never
```

## Cleanup

```bash
npx cdk destroy --context environment=dev --context projectName=test-lib --force
```

## GitHub Actions

The test deployment is automated via GitHub Actions workflow: `.github/workflows/test-network-stack.yml`

