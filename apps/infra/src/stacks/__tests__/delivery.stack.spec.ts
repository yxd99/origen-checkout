import { beforeAll, describe, expect, it } from '@jest/globals';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { rawConfig } from '../../../test/config';
import { loadConfig } from '../../config/env';
import { DeliveryStack } from '../delivery.stack';

describe('DeliveryStack', () => {
  let template: Template;

  beforeAll(() => {
    template = Template.fromStack(
      new DeliveryStack(new App(), 'Delivery', {
        config: loadConfig(rawConfig),
        env: { region: 'us-east-1' },
      }),
    );
  });

  it('trusts only the main branch of the repository', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRoleWithWebIdentity',
            Effect: 'Allow',
            Principal: { Federated: Match.anyValue() },
            Condition: {
              StringEquals: {
                'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
                'token.actions.githubusercontent.com:sub':
                  'repo:owner@1/shop@2:ref:refs/heads/main',
              },
            },
          },
        ],
      },
    });
  });

  it('can only assume the CDK roles', () => {
    const policies = Object.values(template.findResources('AWS::IAM::Policy'));
    const statements = policies.flatMap((policy) => policy.Properties.PolicyDocument.Statement);

    expect(statements).toHaveLength(1);
    expect(statements[0]).toMatchObject({ Action: 'sts:AssumeRole', Effect: 'Allow' });
    expect(statements[0].Resource).toHaveLength(4);
    expect(JSON.stringify(statements[0].Resource)).toContain(':role/cdk-hnb659fds-deploy-role-');
    template.hasResourceProperties('AWS::IAM::Role', { ManagedPolicyArns: Match.absent() });
  });
});
