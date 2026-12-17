import { beforeAll, describe, expect, it } from '@jest/globals';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { rawConfig } from '../../../test/config';
import { loadConfig } from '../../config/env';
import { ApiStack } from '../api.stack';

describe('ApiStack', () => {
  let template: Template;

  beforeAll(() => {
    const config = loadConfig({
      ...rawConfig,
      API_SENTRY_DSN: 'https://public@errors.example.com/1',
      SENTRY_RELEASE: 'abc1234',
    });
    const stack = new ApiStack(new App({ outdir: 'cdk.out/test' }), 'Api', {
      config,
      env: { region: 'us-east-1' },
    });
    template = Template.fromStack(stack);
  });

  it('opens no port to the internet', () => {
    const groups = Object.values(template.findResources('AWS::EC2::SecurityGroup'));
    const rules = Object.values(template.findResources('AWS::EC2::SecurityGroupIngress'));
    const ingress = [
      ...groups.flatMap((group) => group.Properties.SecurityGroupIngress ?? []),
      ...rules.map((rule) => rule.Properties),
    ];

    expect(ingress.length).toBeGreaterThan(0);
    for (const rule of ingress) {
      expect(rule.CidrIp).not.toBe('0.0.0.0/0');
      expect(rule.CidrIpv6).toBeUndefined();
    }
  });

  it('lets only CloudFront reach the API', () => {
    template.hasResourceProperties('AWS::EC2::SecurityGroup', {
      GroupDescription: 'Payments API instance',
      SecurityGroupIngress: Match.absent(),
    });
    template.hasResourceProperties('AWS::EC2::SecurityGroupIngress', {
      SourcePrefixListId: 'pl-0123abcd',
      FromPort: 3000,
      ToPort: 3000,
    });
    template.hasResourceProperties('AWS::CloudFront::VpcOrigin', {
      VpcOriginEndpointConfig: { HTTPPort: 3000, OriginProtocolPolicy: 'http-only' },
    });
  });

  it('keeps the database private, encrypted and out of the template secrets', () => {
    template.hasResourceProperties('AWS::RDS::DBInstance', {
      PubliclyAccessible: false,
      StorageEncrypted: true,
      MasterUserPassword: '{{resolve:ssm-secure:/payments/production/DATABASE_PASSWORD}}',
    });
    template.hasResource('AWS::RDS::DBInstance', { DeletionPolicy: 'Snapshot' });
    template.hasResourceProperties('AWS::EC2::SecurityGroupIngress', {
      SourceSecurityGroupId: Match.anyValue(),
      ToPort: { 'Fn::GetAtt': [Match.stringLikeRegexp('Database'), 'Endpoint.Port'] },
    });
  });

  it('requires IMDSv2 on the API instance', () => {
    template.hasResourceProperties('AWS::EC2::Instance', {
      MetadataOptions: { HttpTokens: 'required', HttpPutResponseHopLimit: 1 },
    });
  });

  it('starts the instance only once it can reach the internet', () => {
    const routes = Object.keys(
      template.findResources('AWS::EC2::Route', { Properties: { InstanceId: Match.anyValue() } }),
    );
    const [instance] = Object.values(
      template.findResources('AWS::EC2::Instance', {
        Properties: { MetadataOptions: Match.anyValue() },
      }),
    );

    expect(routes.length).toBeGreaterThan(0);
    expect(instance!.DependsOn).toEqual(expect.arrayContaining(routes));
  });

  it('lets the instance read only its own parameters', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Deny',
            Action: ['ssm:GetParameter', 'ssm:GetParameters'],
            NotResource: {
              'Fn::Join': ['', Match.arrayWith([':parameter/payments/production/*'])],
            },
          }),
        ]),
      },
    });
  });

  it('never caches API responses', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        Aliases: ['api.example.com'],
        DefaultCacheBehavior: {
          CachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
          ViewerProtocolPolicy: 'https-only',
        },
      },
    });
  });

  it('waits for a healthy release before finishing the deployment', () => {
    template.hasResourceProperties('AWS::SSM::Association', {
      Name: 'AWS-RunShellScript',
      WaitForSuccessTimeoutSeconds: 1200,
      Parameters: {
        commands: Match.arrayWith([
          "export WEB_ORIGIN='https://shop.example.com'",
          "export SENTRY_DSN='https://public@errors.example.com/1'",
          "export SENTRY_RELEASE='abc1234'",
          'set -euo pipefail',
        ]),
      },
    });
  });

  it('keeps Systems Manager from treating the script as a template', () => {
    const [association] = Object.values(template.findResources('AWS::SSM::Association'));
    expect(JSON.stringify(association!.Properties.Parameters.commands)).not.toMatch(/\{\{/);
  });
});
