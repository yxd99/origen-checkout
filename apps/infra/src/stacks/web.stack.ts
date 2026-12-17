import { readFileSync } from 'node:fs';

import type { StackProps } from 'aws-cdk-lib';
import { CfnOutput, Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import {
  CachePolicy,
  Distribution,
  Function,
  FunctionCode,
  FunctionEventType,
  FunctionRuntime,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  HttpVersion,
  ResponseHeadersPolicy,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3';
import type { ISource } from 'aws-cdk-lib/aws-s3-deployment';
import { BucketDeployment, CacheControl } from 'aws-cdk-lib/aws-s3-deployment';
import type { Construct } from 'constructs';

import type { InfraConfig } from '../config/env';

const SPA_ROUTER = readFileSync(new URL('./spa-router.js', import.meta.url), 'utf8');
const HASHED_FILES = 'assets/*';

interface WebStackProps extends StackProps {
  config: InfraConfig;
  site: ISource;
}

const allowedConnections = ({
  API_DOMAIN,
  GATEWAY_BASE_URL,
  WEB_SENTRY_DSN,
}: InfraConfig): string[] => [
  `https://${API_DOMAIN}`,
  new URL(GATEWAY_BASE_URL).origin,
  ...(WEB_SENTRY_DSN ? [`https://${new URL(WEB_SENTRY_DSN).host}`] : []),
];

export const contentSecurityPolicy = (config: InfraConfig): string =>
  [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `connect-src ${allowedConnections(config).join(' ')}`,
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

export class WebStack extends Stack {
  constructor(scope: Construct, id: string, { config, site, ...props }: WebStackProps) {
    super(scope, id, props);

    const bucket = new Bucket(this, 'Site', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const distribution = new Distribution(this, 'WebDistribution', {
      domainNames: [config.WEB_DOMAIN],
      certificate: Certificate.fromCertificateArn(this, 'Certificate', config.CERTIFICATE_ARN),
      defaultRootObject: 'index.html',
      httpVersion: HttpVersion.HTTP2_AND_3,
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: this.createSecurityHeaders(config),
        functionAssociations: [
          {
            eventType: FunctionEventType.VIEWER_REQUEST,
            function: new Function(this, 'SpaRouter', {
              code: FunctionCode.fromInline(SPA_ROUTER),
              runtime: FunctionRuntime.JS_2_0,
            }),
          },
        ],
      },
    });

    const hashedFiles = new BucketDeployment(this, 'HashedFiles', {
      sources: [site],
      destinationBucket: bucket,
      exclude: ['*'],
      include: [HASHED_FILES],
      prune: false,
      cacheControl: [CacheControl.fromString('public, max-age=31536000, immutable')],
    });
    const entryFiles = new BucketDeployment(this, 'EntryFiles', {
      sources: [site],
      destinationBucket: bucket,
      exclude: [HASHED_FILES],
      cacheControl: [CacheControl.fromString('public, max-age=0, must-revalidate')],
      distribution,
      distributionPaths: ['/*'],
    });
    entryFiles.node.addDependency(hashedFiles);

    new CfnOutput(this, 'WebDnsTarget', { value: distribution.distributionDomainName });
  }

  private createSecurityHeaders(config: InfraConfig): ResponseHeadersPolicy {
    return new ResponseHeadersPolicy(this, 'SecurityHeaders', {
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          contentSecurityPolicy: contentSecurityPolicy(config),
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        strictTransportSecurity: { accessControlMaxAge: Duration.days(365), override: true },
      },
    });
  }
}
