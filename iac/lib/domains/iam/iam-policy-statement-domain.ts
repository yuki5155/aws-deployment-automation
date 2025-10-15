export interface IIamPolicyStatementDomain {
  readonly effect: 'Allow' | 'Deny';
  readonly actions: string[];
  readonly resources: string[];
}

export class IamPolicyStatementDomain implements IIamPolicyStatementDomain {
  public readonly effect: 'Allow' | 'Deny';
  public readonly actions: string[];
  public readonly resources: string[];

  constructor(effect: 'Allow' | 'Deny', actions: string[], resources: string[]) {
    this.effect = effect;
    this.actions = actions;
    this.resources = resources;
  }
}

