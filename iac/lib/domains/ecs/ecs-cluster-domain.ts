import { BackendStackProps } from '../../backend-stack';

export interface IEcsClusterDomain {
  readonly environment: string;
  readonly projectName: string;
  getClusterName(): string;
}

export class EcsClusterDomain implements IEcsClusterDomain {
    public readonly environment: string;
    public readonly projectName: string;

  constructor(props: BackendStackProps) {
    this.environment = props.environment;
    this.projectName = props.projectName;
  }

  public getClusterName(): string {
    return `${this.projectName}-${this.environment}-ecs-cluster`;
  }
    
}