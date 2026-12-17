import type { StackProps } from 'aws-cdk-lib';
import { CfnOutput, DefaultStackSynthesizer, Duration, Stack } from 'aws-cdk-lib';
import { CfnOIDCProvider, PolicyStatement, Role, WebIdentityPrincipal } from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

import type { InfraConfig } from '../config/env';

const ISSUER = 'token.actions.githubusercontent.com';
const AUDIENCE = 'sts.amazonaws.com';
const CDK_ROLES = ['deploy', 'file-publishing', 'image-publishing', 'lookup'];

interface DeliveryStackProps extends StackProps {
  config: InfraConfig;
}

export class DeliveryStack extends Stack {
  constructor(scope: Construct, id: string, { config, ...props }: DeliveryStackProps) {
    super(scope, id, props);

    const provider = new CfnOIDCProvider(this, 'GitHubProvider', {
      url: `https://${ISSUER}`,
      clientIdList: [AUDIENCE],
    });

    const role = new Role(this, 'DeployRole', {
      assumedBy: new WebIdentityPrincipal(provider.attrArn, {
        StringEquals: {
          [`${ISSUER}:aud`]: AUDIENCE,
          [`${ISSUER}:sub`]: `repo:${config.DEPLOY_REPOSITORY}:ref:refs/heads/main`,
        },
      }),
      maxSessionDuration: Duration.hours(2),
    });
    role.addToPolicy(
      new PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: CDK_ROLES.map((name) =>
          this.formatArn({
            service: 'iam',
            region: '',
            resource: 'role',
            resourceName: `cdk-${DefaultStackSynthesizer.DEFAULT_QUALIFIER}-${name}-role-${this.account}-${this.region}`,
          }),
        ),
      }),
    );

    new CfnOutput(this, 'DeployRoleArn', { value: role.roleArn });
  }
}
