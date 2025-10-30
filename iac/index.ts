// ============================================================================
// Main CDK Stacks
// ============================================================================

export { NetworkStack } from './lib/network-stack';
export type { NetworkStackProps } from './lib/network-stack';

export { DatabaseStack } from './lib/database-stack';
export type { DatabaseStackProps } from './lib/database-stack';

export { BackendStack } from './lib/backend-stack';
export type { BackendStackProps } from './lib/backend-stack';

export { FrontendStack } from './lib/frontend-stack';
export type { FrontendStackProps } from './lib/frontend-stack';

// ============================================================================
// Utility Functions
// ============================================================================

// CORS utilities
export {
  getCorsEnvironmentConfig,
  buildCorsDomainsForEnvironment
} from './lib/utils/cors-utils';

// Domain utilities
export { 
  extractRootDomain,
  getBackendDomain,
  getFrontendDomain,
  extractBackendDomainFromFrontend
} from './lib/utils/domain-utils';

// Frontend environment utilities
export {
  generateFrontendEnvironmentVariables,
  generateEnvironmentDescription
} from './lib/utils/frontend-env-utils';

// CloudFormation SDK utilities
export {
  CloudformationSdkUtils,
  CloudformationStackStatus
} from './lib/utils/sdks/cloudformation-sdk-utils';
export type { CloudformationSdkUtilsProps } from './lib/utils/sdks/cloudformation-sdk-utils';

// ============================================================================
// Constants and Configuration
// ============================================================================

export * from './lib/config/constants';
export * from './lib/config/env';
export * from './lib/config/iam/iam-default-list';

// ============================================================================
// Requests (for RDS operations)
// ============================================================================

export { RdsRequests } from './lib/requests/rds-requests';
