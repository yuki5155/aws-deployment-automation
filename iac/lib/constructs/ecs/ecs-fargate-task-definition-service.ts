import * as ecs from 'aws-cdk-lib/aws-ecs';
import { IEcsFargateTaskDefinitionDomain } from '../../domains/ecs/ecs-fargate-task-definition-domain';
import { BaseConstruct } from '../base/base-construct';
import { Construct } from 'constructs';


export interface IEcsFargateTaskDefinitionServiceProps {
  readonly taskDefinitionDomain: IEcsFargateTaskDefinitionDomain;
}

export class EcsFargateTaskDefinitionService extends BaseConstruct<IEcsFargateTaskDefinitionServiceProps, ecs.FargateTaskDefinition> {
  public readonly taskDefinition: ecs.FargateTaskDefinition;
  private readonly taskDefinitionDomain: IEcsFargateTaskDefinitionDomain;

  constructor(scope: Construct, id: string, props: IEcsFargateTaskDefinitionServiceProps) {
    super(scope, id, props);
    this.taskDefinitionDomain = props.taskDefinitionDomain;

    // Create resource
    this.taskDefinition = this.createResource(props);
  }

  protected createResource(props: IEcsFargateTaskDefinitionServiceProps): ecs.FargateTaskDefinition {
    return new ecs.FargateTaskDefinition(this, this.node.id, {
      family: this.taskDefinitionDomain.getTaskDefinitionName(),
      cpu: this.taskDefinitionDomain.cpu,
      memoryLimitMiB: this.taskDefinitionDomain.memory,
      taskRole: this.taskDefinitionDomain.taskRole,
      executionRole: this.taskDefinitionDomain.executionRole,
    });
  }

  protected validateProps(props: IEcsFargateTaskDefinitionServiceProps): void {
    this.validateRequiredFields(props, ['taskDefinitionDomain']);
  }

  public static build(scope: Construct, id: string, taskDefinitionDomain: IEcsFargateTaskDefinitionDomain): EcsFargateTaskDefinitionService {
    return new EcsFargateTaskDefinitionService(scope, id, {
      taskDefinitionDomain,
    });
  }
}