import { EcrRepositoryDomain, IEcrRepositoryDomain } from "../../domains/ecs/ecr-repository-domain";
import { BackendStackProps } from "../../backend-stack";

export interface IEcsRepositoryAdapter {
    readonly environment: string;
    readonly projectName: string;
    toDomain(): IEcrRepositoryDomain;
}

export class EcrRepositoryAdapter implements IEcsRepositoryAdapter {
    public readonly environment: string;
    public readonly projectName: string;

    constructor(props: BackendStackProps) {
        this.environment = props.environment;
        this.projectName = props.projectName;
    }

    public toDomain(): IEcrRepositoryDomain {
        return new EcrRepositoryDomain(this.environment, this.projectName);
    }

    static build(props: BackendStackProps): IEcsRepositoryAdapter {
        return new EcrRepositoryAdapter(props);
    }
}