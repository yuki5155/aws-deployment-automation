import { BackendStackProps } from "../../backend-stack";
import { IEcsClusterDomain, EcsClusterDomain } from "../../domains/ecs/ecs-cluster-domain";

export interface IEcsClusterAdapter {
    readonly environment: string;
    readonly projectName: string;
    toDomain(): IEcsClusterDomain;
}

export class EcsClusterAdapter implements IEcsClusterAdapter {
    public readonly environment: string;
    public readonly projectName: string;

    constructor(props: BackendStackProps) {
        this.environment = props.environment;
        this.projectName = props.projectName;
    }

    public toDomain(): IEcsClusterDomain {
        return new EcsClusterDomain(this.environment, this.projectName);
    }

    static build(props: BackendStackProps): IEcsClusterAdapter {
        return new EcsClusterAdapter(props);
    }
}

