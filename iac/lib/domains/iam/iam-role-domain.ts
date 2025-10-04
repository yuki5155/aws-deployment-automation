export interface IIamRoleDomain {
  readonly assumedBy: string;
  readonly description: string;
  readonly managedPolicies: string[];
}

export class IamRoleDomain implements IIamRoleDomain {
  public readonly assumedBy: string;
  public readonly description: string;
  public readonly managedPolicies: string[];

  constructor(assumedBy: string, description: string, managedPolicies: string[] = []) {
    this.assumedBy = assumedBy;
    this.description = description;
    this.managedPolicies = managedPolicies;
  }
}

