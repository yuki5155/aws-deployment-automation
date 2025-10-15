import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { createEcsServiceName } from '../../config/constants';

export interface IEcsFargateServiceDomain {
  readonly environment: string;
  readonly projectName: string;
  readonly serviceName: string;
  readonly desiredCount: number;
  readonly assignPublicIp: boolean;
  readonly subnetType: ec2.SubnetType;
  readonly enableExecuteCommand: boolean;
  readonly minHealthyPercent: number;
  readonly maxHealthyPercent: number;
  readonly circuitBreakerEnabled: boolean;
  readonly circuitBreakerRollback: boolean;
  readonly healthCheckGracePeriod: cdk.Duration;
  getServiceName(): string;
  getSubnetConfigDescription(): string;
}

export class EcsFargateServiceDomain implements IEcsFargateServiceDomain {
  public readonly environment: string;
  public readonly projectName: string;
  public readonly serviceName: string;
  public readonly desiredCount: number;
  public readonly assignPublicIp: boolean;
  public readonly subnetType: ec2.SubnetType;
  public readonly enableExecuteCommand: boolean;
  public readonly minHealthyPercent: number;
  public readonly maxHealthyPercent: number;
  public readonly circuitBreakerEnabled: boolean;
  public readonly circuitBreakerRollback: boolean;
  public readonly healthCheckGracePeriod: cdk.Duration;

  constructor(
    environment: string,
    projectName: string,
    vpc: ec2.IVpc,
    serviceName: string,
    desiredCountOverride?: number
  ) {
    this.environment = environment;
    this.projectName = projectName;
    this.serviceName = serviceName;

    // Business rule: Determine subnet configuration based on VPC structure
    const hasPrivateSubnets = vpc.privateSubnets.length > 0;
    if (hasPrivateSubnets) {
      this.subnetType = ec2.SubnetType.PRIVATE_WITH_EGRESS; // Use private subnets (for VPC endpoint access)
      this.assignPublicIp = false;
    } else {
      this.subnetType = ec2.SubnetType.PUBLIC; // Fallback: public subnets (for minimal configuration)
      this.assignPublicIp = true;
    }

    // Business rule: High availability in production, cost optimization in development
    // Allow override via props.desiredCount for flexibility
    this.desiredCount = desiredCountOverride || this.getDesiredCountByEnvironment();

    // Business rule: Enabled in all environments for security and troubleshooting
    this.enableExecuteCommand = true;

    // Business rule: Deployment strategy - Rolling update configuration
    // Keep at least 50% of instances running while allowing temporary scaling up to 200%
    this.minHealthyPercent = 50; // Some instances remain running during deployment
    this.maxHealthyPercent = 200; // Can temporarily increase instance count during deployment

    // Business rule: Enable circuit breaker for automatic rollback
    this.circuitBreakerEnabled = true;
    this.circuitBreakerRollback = true; // Automatic rollback on deployment failure

    // Business rule: Health check grace period
    // 180 seconds considering initialization time for database startup, etc.
    this.healthCheckGracePeriod = cdk.Duration.seconds(180);
  }

  /**
   * Get ECS service name
   * Use existing naming convention function
   */
  public getServiceName(): string {
    return createEcsServiceName(this.projectName, this.environment, this.serviceName);
  }

  /**
   * Determine desired count based on environment
   * Business rule: 2 instances in production (high availability), 1 instance in development (cost optimization)
   */
  private getDesiredCountByEnvironment(): number {
    return this.environment === 'prod' ? 2 : 1;
  }

  /**
   * Get subnet configuration description (for log output)
   */
  public getSubnetConfigDescription(): string {
    const hasPrivateSubnets = this.subnetType === ec2.SubnetType.PRIVATE_WITH_EGRESS;
    return hasPrivateSubnets
      ? 'Private subnets with VPC endpoints'
      : 'Public subnets (minimal cost)';
  }
}

