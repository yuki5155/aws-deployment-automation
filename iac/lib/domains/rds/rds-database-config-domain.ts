import * as ecs from 'aws-cdk-lib/aws-ecs';
import { RdsRequests } from '../../requests/rds-requests';

export interface IRdsDatabaseConfigDomain {
  readonly environmentVariables?: Record<string, string>;
  readonly secrets?: Record<string, ecs.Secret>;
  readonly clusterArn?: string;
  readonly rdsRequests?: RdsRequests;
  hasDatabase(): boolean;
}

export class RdsDatabaseConfigDomain implements IRdsDatabaseConfigDomain {
  public readonly environmentVariables?: Record<string, string>;
  public readonly secrets?: Record<string, ecs.Secret>;
  public readonly clusterArn?: string;
  public readonly rdsRequests?: RdsRequests;

  constructor(
    environmentVariables?: Record<string, string>,
    secrets?: Record<string, ecs.Secret>,
    clusterArn?: string,
    rdsRequests?: RdsRequests
  ) {
    this.environmentVariables = environmentVariables;
    this.secrets = secrets;
    this.clusterArn = clusterArn;
    this.rdsRequests = rdsRequests;
  }

  /**
   * Check if database configuration is available
   */
  public hasDatabase(): boolean {
    return !!(this.environmentVariables && this.secrets && this.clusterArn);
  }

  /**
   * Static factory method to create an empty configuration (no database)
   */
  static buildEmpty(): RdsDatabaseConfigDomain {
    return new RdsDatabaseConfigDomain();
  }

  /**
   * Static factory method to create a configuration with database
   */
  static build(
    environmentVariables: Record<string, string>,
    secrets: Record<string, ecs.Secret>,
    clusterArn: string,
    rdsRequests: RdsRequests
  ): RdsDatabaseConfigDomain {
    return new RdsDatabaseConfigDomain(
      environmentVariables,
      secrets,
      clusterArn,
      rdsRequests
    );
  }
}

