# Custom Container Configuration Guide

This guide explains how to configure custom environment variables and secrets for your ECS containers using the CDK library.

## Table of Contents
- [Overview](#overview)
- [Architecture](#architecture)
- [Usage Examples](#usage-examples)
- [API Reference](#api-reference)
- [Advanced Use Cases](#advanced-use-cases)
- [Best Practices](#best-practices)

## Overview

The CDK library now supports custom environment variables and secrets configuration, allowing you to:
- Add custom environment variables alongside default configurations
- Add custom secrets from AWS Secrets Manager
- Override default configurations entirely
- Maintain backward compatibility with existing stacks

### Key Features
- ✅ Merge custom configurations with defaults
- ✅ Override defaults when needed
- ✅ Type-safe configuration
- ✅ Validation at build time
- ✅ Follows layered architecture pattern

## Architecture

The implementation follows a strict layered architecture:

```
┌─────────────────────────────────────────────────────────┐
│ bin/backend.ts (Entry Point)                            │
│ - User configures custom env vars and secrets          │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ Request Layer                                           │
│ - ContainerConfigRequests                               │
│ - Input validation and structuring                      │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ Adapter Layer                                           │
│ - ContainerConfigAdapter                                │
│ - Converts BackendStackProps to Domain                  │
│ - Builds default configurations                         │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ Domain Layer                                            │
│ - ContainerConfigDomain                                 │
│ - Business logic for merging configurations             │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ backend-stack.ts                                        │
│ - Uses merged configuration in ECS containers           │
└─────────────────────────────────────────────────────────┘
```

## Usage Examples

### Example 1: Add Custom Environment Variables

Add custom environment variables that will be merged with default configurations:

```typescript
import { ContainerConfigRequests } from '../lib/requests/container-config-requests';

const containerConfigRequests = ContainerConfigRequests.build({
  CUSTOM_ENV_VAR: 'custom-value',
  API_KEY: 'your-api-key',
  FEATURE_FLAG_ENABLED: 'true',
  LOG_LEVEL: 'debug'
});

new BackendStack(app, stackName, {
  // ... other props
  containerConfigRequests,
});
```

**Result:** Custom environment variables are added alongside defaults. If a custom variable has the same name as a default, the custom value takes precedence.

### Example 2: Add Custom Secrets

Add secrets from AWS Secrets Manager:

```typescript
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { ContainerConfigRequests } from '../lib/requests/container-config-requests';

// Reference an existing secret
const mySecret = secretsmanager.Secret.fromSecretNameV2(
  app,
  'MyCustomSecret',
  'my-secret-name'
);

const containerConfigRequests = ContainerConfigRequests.build(
  undefined, // No custom env vars
  {
    MY_SECRET_KEY: ecs.Secret.fromSecretsManager(mySecret, 'key'),
    API_TOKEN: ecs.Secret.fromSecretsManager(mySecret, 'api-token')
  }
);

new BackendStack(app, stackName, {
  // ... other props
  containerConfigRequests,
});
```

**Result:** Custom secrets are added alongside default database credentials.

### Example 3: Add Both Environment Variables and Secrets

Combine custom environment variables and secrets:

```typescript
const mySecret = secretsmanager.Secret.fromSecretNameV2(
  app,
  'MyCustomSecret',
  'my-app-secrets'
);

const containerConfigRequests = ContainerConfigRequests.build(
  {
    CUSTOM_ENV_VAR: 'custom-value',
    FEATURE_FLAG_ENABLED: 'true',
    API_ENDPOINT: 'https://api.example.com'
  },
  {
    API_SECRET: ecs.Secret.fromSecretsManager(mySecret, 'api-key'),
    THIRD_PARTY_TOKEN: ecs.Secret.fromSecretsManager(mySecret, 'third-party-token')
  }
);

new BackendStack(app, stackName, {
  // ... other props
  containerConfigRequests,
});
```

### Example 4: Override Default Configurations

Replace all default environment variables and secrets:

```typescript
const containerConfigRequests = ContainerConfigRequests.build(
  {
    CUSTOM_ENV: 'value',
    PORT: '8080'
  },
  {
    CUSTOM_SECRET: ecs.Secret.fromSecretsManager(mySecret)
  },
  true // overrideDefaults = true
);

new BackendStack(app, stackName, {
  // ... other props
  containerConfigRequests,
});
```

⚠️ **Warning:** When `overrideDefaults` is `true`, ALL default configurations are replaced. Use this carefully as it may break your application if required environment variables are missing.

### Example 5: Different Configurations per Environment

Configure different values for different environments:

```typescript
const environment = getEnvironment(app, 'dev');

let containerConfigRequests;

if (environment === 'production') {
  const prodSecret = secretsmanager.Secret.fromSecretNameV2(
    app,
    'ProdSecret',
    'production-secrets'
  );
  
  containerConfigRequests = ContainerConfigRequests.build(
    {
      LOG_LEVEL: 'info',
      FEATURE_FLAG_ENABLED: 'true'
    },
    {
      API_KEY: ecs.Secret.fromSecretsManager(prodSecret, 'api-key')
    }
  );
} else {
  // Development environment
  containerConfigRequests = ContainerConfigRequests.build(
    {
      LOG_LEVEL: 'debug',
      FEATURE_FLAG_ENABLED: 'false'
    }
  );
}

new BackendStack(app, stackName, {
  // ... other props
  containerConfigRequests,
});
```

## API Reference

### ContainerConfigRequests

Main class for configuring custom environment variables and secrets.

#### Methods

##### `ContainerConfigRequests.build()`

Creates a new container configuration request.

```typescript
static build(
  customEnvironmentVariables?: ICustomEnvironmentVariables,
  customSecrets?: ICustomSecrets,
  overrideDefaults?: boolean
): ContainerConfigRequests
```

**Parameters:**
- `customEnvironmentVariables` (optional): Object with custom environment variables
- `customSecrets` (optional): Object with ECS secrets
- `overrideDefaults` (optional, default: `false`): If `true`, replaces all defaults

**Returns:** `ContainerConfigRequests` instance

##### `ContainerConfigRequests.buildEmpty()`

Creates an empty configuration (uses only defaults).

```typescript
static buildEmpty(): ContainerConfigRequests
```

#### Properties

- `customEnvironmentVariables`: Custom environment variables
- `customSecrets`: Custom secrets
- `overrideDefaults`: Whether to override defaults

#### Methods (Instance)

- `hasCustomEnvironmentVariables()`: Check if custom env vars are provided
- `hasCustomSecrets()`: Check if custom secrets are provided
- `hasCustomConfiguration()`: Check if any custom config is provided

### Default Environment Variables

The following environment variables are set by default:

```typescript
{
  ENV: string,                    // Environment name (dev, staging, prod)
  PORT: string,                   // Container port
  SKIP_MIGRATIONS: 'true',        // Skip migrations in app container
  DEPLOYMENT_TIMESTAMP: string,   // ISO timestamp of deployment
  // CORS configuration (if domain is configured)
  CORS_ALLOW_ORIGINS: string,
  CORS_ALLOW_CREDENTIALS: string,
  // Database configuration (if database stack is deployed)
  POSTGRES_HOST: string,
  POSTGRES_PORT: string,
  POSTGRES_DB: string,
}
```

### Default Secrets

The following secrets are set by default (when database is configured):

```typescript
{
  POSTGRES_USER: ecs.Secret,      // From RDS secret
  POSTGRES_PASSWORD: ecs.Secret,  // From RDS secret
}
```

## Advanced Use Cases

### Use Case 1: Multi-Region Configuration

```typescript
const region = getCdkDefaultRegion();

const containerConfigRequests = ContainerConfigRequests.build({
  AWS_REGION: region,
  REGIONAL_ENDPOINT: `https://api.${region}.example.com`
});
```

### Use Case 2: Feature Flags

```typescript
const containerConfigRequests = ContainerConfigRequests.build({
  FEATURE_NEW_UI: 'true',
  FEATURE_BETA_API: 'false',
  FEATURE_EXPERIMENTAL: 'false'
});
```

### Use Case 3: Third-Party Integrations

```typescript
const thirdPartySecrets = secretsmanager.Secret.fromSecretNameV2(
  app,
  'ThirdPartySecrets',
  'integrations/third-party'
);

const containerConfigRequests = ContainerConfigRequests.build(
  {
    STRIPE_WEBHOOK_URL: 'https://api.stripe.com/webhooks',
    SENDGRID_API_ENDPOINT: 'https://api.sendgrid.com'
  },
  {
    STRIPE_API_KEY: ecs.Secret.fromSecretsManager(thirdPartySecrets, 'stripe-api-key'),
    SENDGRID_API_KEY: ecs.Secret.fromSecretsManager(thirdPartySecrets, 'sendgrid-api-key')
  }
);
```

## Best Practices

### 1. Use Secrets for Sensitive Data

❌ **Don't:**
```typescript
const containerConfigRequests = ContainerConfigRequests.build({
  API_KEY: 'sk_live_123456789',  // Hard-coded secret in code
});
```

✅ **Do:**
```typescript
const secret = secretsmanager.Secret.fromSecretNameV2(app, 'Secret', 'my-secrets');
const containerConfigRequests = ContainerConfigRequests.build(
  undefined,
  {
    API_KEY: ecs.Secret.fromSecretsManager(secret, 'api-key')
  }
);
```

### 2. Environment-Specific Configurations

Use different configurations for different environments:

```typescript
const config = environment === 'production'
  ? { LOG_LEVEL: 'info', DEBUG: 'false' }
  : { LOG_LEVEL: 'debug', DEBUG: 'true' };

const containerConfigRequests = ContainerConfigRequests.build(config);
```

### 3. Validate Custom Configurations

The library validates configurations at build time, but you should still ensure:
- Environment variable keys are non-empty strings
- Values are strings
- Secrets are properly configured in AWS Secrets Manager

### 4. Document Custom Variables

Document any custom environment variables your application expects:

```typescript
/**
 * Custom Environment Variables:
 * - CUSTOM_API_ENDPOINT: Endpoint for external API
 * - FEATURE_FLAG_ENABLED: Enable beta features (true/false)
 * - LOG_LEVEL: Logging level (debug, info, warn, error)
 */
const containerConfigRequests = ContainerConfigRequests.build({
  CUSTOM_API_ENDPOINT: 'https://api.example.com',
  FEATURE_FLAG_ENABLED: 'false',
  LOG_LEVEL: 'info'
});
```

### 5. Avoid Overriding Defaults Unless Necessary

Only use `overrideDefaults: true` when you need complete control:

```typescript
// ✅ Recommended: Merge with defaults
const containerConfigRequests = ContainerConfigRequests.build(
  { CUSTOM_VAR: 'value' }
);

// ⚠️ Use with caution: Replaces all defaults
const containerConfigRequests = ContainerConfigRequests.build(
  { CUSTOM_VAR: 'value' },
  undefined,
  true  // This removes all default configs!
);
```

### 6. Keep Secrets Organized

Use a consistent naming convention and structure in Secrets Manager:

```
project-name/
  ├── dev/
  │   ├── api-keys
  │   └── database
  ├── staging/
  │   ├── api-keys
  │   └── database
  └── production/
      ├── api-keys
      └── database
```

### 7. Test Configuration Changes

Always test configuration changes in a non-production environment first:

```bash
# Test with development environment
cdk synth --context environment=dev

# Deploy to development
cdk deploy --context environment=dev

# Only deploy to production after validation
cdk deploy --context environment=prod
```

## Troubleshooting

### Common Issues

#### 1. Secret Not Found

**Error:** `Secret not found: my-secret-name`

**Solution:** Ensure the secret exists in AWS Secrets Manager in the same region:

```bash
aws secretsmanager list-secrets --region us-east-1
```

#### 2. Invalid Environment Variable Key

**Error:** `Invalid environment variable key: `

**Solution:** Ensure all keys are non-empty strings:

```typescript
// ❌ Invalid
const config = { '': 'value' };

// ✅ Valid
const config = { 'MY_VAR': 'value' };
```

#### 3. Permission Denied to Access Secret

**Error:** `AccessDeniedException: User is not authorized to perform: secretsmanager:GetSecretValue`

**Solution:** Ensure the ECS task execution role has permission to access the secret. The library automatically grants access to secrets in the pattern `${projectName}-${environment}-*`.

## Migration Guide

### Migrating from Hardcoded Configurations

**Before:**
```typescript
// Hardcoded in backend-stack.ts
environment: {
  MY_CUSTOM_VAR: 'value',
  // ... other vars
}
```

**After:**
```typescript
// In bin/backend.ts
const containerConfigRequests = ContainerConfigRequests.build({
  MY_CUSTOM_VAR: 'value'
});

new BackendStack(app, stackName, {
  // ... other props
  containerConfigRequests
});
```

## Support

For issues or questions:
1. Check the [troubleshooting section](#troubleshooting)
2. Review the [examples](#usage-examples)
3. Open an issue in the repository

## Version History

- **v1.0.0** (2025-10-30): Initial release
  - Support for custom environment variables
  - Support for custom secrets
  - Merge and override modes
  - Full backward compatibility

