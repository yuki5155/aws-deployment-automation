import * as iam from 'aws-cdk-lib/aws-iam';
import { BackendStackProps } from '../../backend-stack';
import { 
  IEcsFargateTaskDefinitionDomain, 
  EcsFargateTaskDefinitionDomain 
} from '../../domains/ecs/ecs-fargate-task-definition-domain';

export interface IAppTaskDefinitionAdapterProps {
  readonly backendStackProps: BackendStackProps;
  readonly taskRole: iam.Role;
  readonly executionRole: iam.Role;
  readonly serviceName?: string;
  readonly taskName?: string;
  readonly cpu?: number;
  readonly memory?: number;
}

export interface IAppTaskDefinitionAdapter {
  readonly environment: string;
  readonly projectName: string;
  readonly serviceName: string;
  readonly taskName: string | null;
  readonly cpu: number;
  readonly memory: number;
  readonly taskRole: iam.Role;
  readonly executionRole: iam.Role;
  toDomain(): IEcsFargateTaskDefinitionDomain;
}

export class AppTaskDefinitionAdapter implements IAppTaskDefinitionAdapter {
  public readonly environment: string;
  public readonly projectName: string;
  public readonly serviceName: string;
  public readonly taskName: string | null;
  public readonly cpu: number;
  public readonly memory: number;
  public readonly taskRole: iam.Role;
  public readonly executionRole: iam.Role;

  constructor(props: IAppTaskDefinitionAdapterProps) {
    this.environment = props.backendStackProps.environment;
    this.projectName = props.backendStackProps.projectName;
    this.serviceName = props.serviceName || 'backend';
    this.taskName = props.taskName || null;
    this.cpu = props.cpu || props.backendStackProps.cpu;
    this.memory = props.memory || props.backendStackProps.memory;
    this.taskRole = props.taskRole;
    this.executionRole = props.executionRole;
  }

  public toDomain(): IEcsFargateTaskDefinitionDomain {
    return new EcsFargateTaskDefinitionDomain(
      this.environment,
      this.projectName,
      this.serviceName,
      this.taskName,
      this.cpu,
      this.memory,
      this.taskRole,
      this.executionRole
    );
  }

  static build(
    backendStackProps: BackendStackProps,
    taskRole: iam.Role,
    executionRole: iam.Role,
    serviceName?: string
  ): IAppTaskDefinitionAdapter {
    return new AppTaskDefinitionAdapter({
      backendStackProps,
      taskRole,
      executionRole,
      serviceName,
    });
  }
}

