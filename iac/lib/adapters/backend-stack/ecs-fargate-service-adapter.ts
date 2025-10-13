import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { BackendStackProps } from "../../backend-stack";
import { IEcsFargateServiceDomain, EcsFargateServiceDomain } from "../../domains/ecs/ecs-fargate-service-domain";

export interface IEcsFargateServiceAdapter {
    readonly environment: string;
    readonly projectName: string;
    readonly vpc: ec2.IVpc;
    readonly serviceName: string;
    readonly desiredCountOverride?: number;
    toDomain(): IEcsFargateServiceDomain;
}

export class EcsFargateServiceAdapter implements IEcsFargateServiceAdapter {
    public readonly environment: string;
    public readonly projectName: string;
    public readonly vpc: ec2.IVpc;
    public readonly serviceName: string;
    public readonly desiredCountOverride?: number;

    constructor(props: BackendStackProps, vpc: ec2.IVpc, serviceName: string) {
        this.environment = props.environment;
        this.projectName = props.projectName;
        this.vpc = vpc;
        this.serviceName = serviceName;
        this.desiredCountOverride = props.desiredCount;
    }

    public toDomain(): IEcsFargateServiceDomain {
        return new EcsFargateServiceDomain(
            this.environment,
            this.projectName,
            this.vpc,
            this.serviceName,
            this.desiredCountOverride
        );
    }

    static build(props: BackendStackProps, vpc: ec2.IVpc, serviceName: string): IEcsFargateServiceAdapter {
        return new EcsFargateServiceAdapter(props, vpc, serviceName);
    }
}

