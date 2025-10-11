import { CloudFormationClient, DescribeStacksCommand, Stack } from '@aws-sdk/client-cloudformation';

export enum CloudformationStackStatus {
  CREATE_COMPLETE = 'CREATE_COMPLETE',
  UPDATE_COMPLETE = 'UPDATE_COMPLETE',
  CREATE_IN_PROGRESS = 'CREATE_IN_PROGRESS',
  CREATE_FAILED = 'CREATE_FAILED',
  DELETE_COMPLETE = 'DELETE_COMPLETE',
  DELETE_IN_PROGRESS = 'DELETE_IN_PROGRESS',
  DELETE_FAILED = 'DELETE_FAILED',
}

export interface CloudformationSdkUtilsProps {
  readonly stackName: string;
  readonly client: CloudFormationClient;
  readonly isDeployed: boolean;
  getOutputByKey(key: string): string | null;
}

export class CloudformationSdkUtils implements CloudformationSdkUtilsProps {
  public readonly client: CloudFormationClient;
  private stack?: Stack;
  private outputs: Record<string, string>;
  public isDeployed: boolean;

  private constructor(public readonly stackName: string) {
    this.stackName = stackName;
    this.client = new CloudFormationClient({});
    this.isDeployed = false;
    this.outputs = {};
  }

  public static async create(stackName: string): Promise<CloudformationSdkUtils> {
    const instance = new CloudformationSdkUtils(stackName);
    await instance.initialize();
    return instance;
  }

  private async initialize() {
    try {
      const command = new DescribeStacksCommand({ StackName: this.stackName });
      const response = await this.client.send(command);
      this.stack = response.Stacks?.[0];
      if (!this.stack) {
        this.isDeployed = false;
        return;
      } 
      const validStatuses = [
        CloudformationStackStatus.CREATE_COMPLETE.toString(),
        CloudformationStackStatus.UPDATE_COMPLETE.toString()
      ];
      this.isDeployed = validStatuses.includes(this.stack?.StackStatus || '');
      this.outputs = this.stack?.Outputs?.reduce((acc, output) => {
        acc[output.OutputKey || ''] = output.OutputValue || '';
        return acc;
      }, {} as Record<string, string>) || {};
    } catch (error) {
      console.log(`Database stack '${this.stackName}' not found or error occurred. Proceeding without database.`);
      this.isDeployed = false;
    }
  }

  public getOutputByKey(key: string) {
    if (!this.isDeployed) {
      return null;
    }
    if (!this.outputs[key]) {
      return null;
    }
    return this.outputs[key];
  }

}

