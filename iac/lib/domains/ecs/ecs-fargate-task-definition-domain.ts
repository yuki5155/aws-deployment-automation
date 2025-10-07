import * as iam from 'aws-cdk-lib/aws-iam';
import { createEcsTaskDefinitionName } from '../../config/constants';

export interface IEcsFargateTaskDefinitionDomain {
  readonly environment: string;
  readonly projectName: string;
  readonly serviceName: string;
  readonly cpu: number;
  readonly memory: number;
  readonly taskRole: iam.Role;
  readonly executionRole: iam.Role;
  readonly getTaskDefinitionName: () => string;
}

export class EcsFargateTaskDefinitionDomain implements IEcsFargateTaskDefinitionDomain {
  public readonly environment: string;
  public readonly projectName: string;
  public readonly serviceName: string;
  public readonly taskName: string | null;
  public readonly cpu: number;
  public readonly memory: number;
  public readonly taskRole: iam.Role;
  public readonly executionRole: iam.Role;
    
  constructor(environment: string, projectName: string, serviceName: string, taskName: string | null, cpu: number, memory: number, taskRole: iam.Role, executionRole: iam.Role) {
    this.environment = environment;
    this.projectName = projectName;
    this.serviceName = serviceName;
    this.taskName = taskName;
    this.cpu = cpu;
    this.memory = memory;
    this.taskRole = taskRole;
    this.executionRole = executionRole;
  }

  public getTaskDefinitionName(): string {
    if (this.taskName) {
      return createEcsTaskDefinitionName(this.projectName, this.environment, this.serviceName, this.taskName);
    }
    return createEcsTaskDefinitionName(this.projectName, this.environment, this.serviceName);
  }
}