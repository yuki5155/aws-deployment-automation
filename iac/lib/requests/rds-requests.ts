export interface IRdsRequests {
    readonly clusterEndpoint: string
    readonly clusterPort: string
    readonly databaseName: string
    readonly secretArn: string
    readonly clusterArn: string
}

export class RdsRequests implements IRdsRequests {
    readonly clusterEndpoint: string
    readonly clusterPort: string
    readonly databaseName: string
    readonly secretArn: string
    readonly clusterArn: string

    constructor(clusterEndpoint: string, clusterPort: string, databaseName: string, secretArn: string, clusterArn: string) {
        this.clusterEndpoint = clusterEndpoint;
        this.clusterPort = clusterPort;
        this.databaseName = databaseName;
        this.secretArn = secretArn;
        this.clusterArn = clusterArn;
    }

    public inFulfill(props: IRdsRequests) {
        return this.clusterEndpoint === props.clusterEndpoint &&
            this.clusterPort === props.clusterPort &&
            this.databaseName === props.databaseName &&
            this.secretArn === props.secretArn &&
            this.clusterArn === props.clusterArn;
    }
    static build(clusterEndpoint: string, clusterPort: string, databaseName: string, secretArn: string, clusterArn: string) {
        return new RdsRequests(clusterEndpoint, clusterPort, databaseName, secretArn, clusterArn);
    }
}

