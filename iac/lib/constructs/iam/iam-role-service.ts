import { Construct } from 'constructs';
import * as iam from 'aws-cdk-lib/aws-iam';
import { IIamPolicyStatementDomain } from '../../domains/iam/iam-policy-statement-domain';
import { IIamRoleDomain } from '../../domains/iam/iam-role-domain';
import { BaseConstruct } from '../base/base-construct';

export interface IamRoleServiceProps {
  readonly roleDomain: IIamRoleDomain;
  readonly policyStatements: IIamPolicyStatementDomain[];
  readonly managedPolicies?: iam.IManagedPolicy[];
}

export class IamRoleService extends BaseConstruct<IamRoleServiceProps, iam.Role> {
  public readonly role: iam.Role;
  private readonly roleDomain: IIamRoleDomain;

  constructor(scope: Construct, id: string, props: IamRoleServiceProps) {
    super(scope, id, props);
    this.roleDomain = props.roleDomain;
    
    // Create resource
    this.role = this.createResource(props);
  }

  /**
   * Create IAM Role resource
   * Note: Child Construct ID is same as parent to keep hierarchy shallow
   */
  protected createResource(props: IamRoleServiceProps): iam.Role {
    const role = new iam.Role(this, this.node.id, {
      assumedBy: new iam.ServicePrincipal(props.roleDomain.assumedBy),
      description: props.roleDomain.description,
    });

    // Add managed policies from domain
    props.roleDomain.managedPolicies.forEach(policyName => {
      role.addManagedPolicy(
        iam.ManagedPolicy.fromAwsManagedPolicyName(policyName)
      );
    });

    // Add managed policies from props (optional)
    if (props.managedPolicies) {
      props.managedPolicies.forEach(policy => {
        role.addManagedPolicy(policy);
      });
    }

    // Add custom policy statements
    props.policyStatements.forEach(statement => {
      role.addToPolicy(new iam.PolicyStatement({
        effect: statement.effect === 'Allow' ? iam.Effect.ALLOW : iam.Effect.DENY,
        actions: statement.actions,
        resources: statement.resources,
      }));
    });

    return role;
  }

  /**
   * Props validation
   */
  protected validateProps(props: IamRoleServiceProps): void {
    this.validateRequiredFields(props, ['roleDomain', 'policyStatements']);
  }

  public getRoleArn(): string {
    return this.role.roleArn;
  }

  public getRoleName(): string {
    return this.role.roleName;
  }

  /**
   * Static factory method: easily create a role
   */
  public static build(
    scope: Construct,
    id: string,
    roleDomain: IIamRoleDomain,
    policyStatements: IIamPolicyStatementDomain[],
    managedPolicies?: iam.IManagedPolicy[]
  ): IamRoleService {
    return new IamRoleService(scope, id, {
      roleDomain,
      policyStatements,
      managedPolicies,
    });
  }
}

