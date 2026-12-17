import { fileURLToPath } from 'node:url';

import type { StackProps } from 'aws-cdk-lib';
import { CfnOutput, Duration, IgnoreMode, RemovalPolicy, SecretValue, Stack } from 'aws-cdk-lib';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import {
  AllowedMethods,
  CachePolicy,
  Distribution,
  HttpVersion,
  OriginProtocolPolicy,
  OriginRequestPolicy,
  PriceClass,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { VpcOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import type { IMachineImage } from 'aws-cdk-lib/aws-ec2';
import {
  BlockDeviceVolume,
  EbsDeviceVolumeType,
  HttpTokens,
  Instance,
  InstanceClass,
  InstanceSize,
  InstanceType,
  IpAddresses,
  MachineImage,
  NatProvider,
  NatTrafficDirection,
  Peer,
  Port,
  SecurityGroup,
  SubnetType,
  Vpc,
} from 'aws-cdk-lib/aws-ec2';
import { DockerImageAsset, Platform } from 'aws-cdk-lib/aws-ecr-assets';
import {
  Effect,
  ManagedPolicy,
  PolicyStatement,
  Role,
  ServicePrincipal,
} from 'aws-cdk-lib/aws-iam';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import {
  CaCertificate,
  Credentials,
  DatabaseInstance,
  DatabaseInstanceEngine,
  PostgresEngineVersion,
  StorageType,
} from 'aws-cdk-lib/aws-rds';
import { CfnAssociation } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';

import type { InfraConfig } from '../config/env';
import { deployCommands } from '../deploy/deploy-commands';

const REPOSITORY_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const API_PORT = 3000;
const DATABASE = { user: 'payments', name: 'payments' };
const DATABASE_CA = 'Root CA RSA2048 G1';
const DEPLOY_TIMEOUT = Duration.minutes(20);
const MICRO = InstanceType.of(InstanceClass.T4G, InstanceSize.MICRO);

interface ApiStackProps extends StackProps {
  config: InfraConfig;
}

export class ApiStack extends Stack {
  constructor(scope: Construct, id: string, { config, ...props }: ApiStackProps) {
    super(scope, id, props);

    const machineImage = MachineImage.genericLinux({ [this.region]: config.MACHINE_IMAGE_ID });
    const vpc = this.createNetwork(config, machineImage);

    const apiSecurityGroup = new SecurityGroup(this, 'ApiSecurityGroup', {
      vpc,
      description: 'Payments API instance',
      allowAllOutbound: false,
    });
    apiSecurityGroup.addIngressRule(
      Peer.prefixList(config.CLOUDFRONT_PREFIX_LIST_ID),
      Port.tcp(API_PORT),
      'CloudFront',
    );
    apiSecurityGroup.addEgressRule(Peer.anyIpv4(), Port.HTTPS, 'AWS services and gateway');

    const database = this.createDatabase(vpc, config);
    database.connections.allowDefaultPortFrom(apiSecurityGroup, 'Payments API');

    const logGroup = new LogGroup(this, 'ApiLogs', {
      retention: RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const apiImage = this.createImage('ApiImage', 'runtime');
    const migrateImage = this.createImage('MigrateImage', 'migrate');

    const role = new Role(this, 'ApiRole', {
      assumedBy: new ServicePrincipal('ec2.amazonaws.com'),
      managedPolicies: [ManagedPolicy.fromAwsManagedPolicyName('AmazonSSMManagedInstanceCore')],
    });
    role.addToPolicy(
      new PolicyStatement({
        effect: Effect.DENY,
        actions: ['ssm:GetParameter', 'ssm:GetParameters'],
        notResources: [
          this.formatArn({
            service: 'ssm',
            resource: 'parameter',
            resourceName: `${config.PARAMETER_PATH.slice(1)}/*`,
          }),
        ],
      }),
    );
    logGroup.grantWrite(role);
    apiImage.repository.grantPull(role);
    migrateImage.repository.grantPull(role);

    const instance = new Instance(this, 'ApiInstance', {
      vpc,
      vpcSubnets: {
        subnetType: SubnetType.PRIVATE_WITH_EGRESS,
        availabilityZones: [vpc.availabilityZones[0]!],
      },
      instanceType: MICRO,
      machineImage,
      role,
      securityGroup: apiSecurityGroup,
      httpTokens: HttpTokens.REQUIRED,
      httpPutResponseHopLimit: 1,
      blockDevices: [
        {
          deviceName: '/dev/xvda',
          volume: BlockDeviceVolume.ebs(16, {
            encrypted: true,
            volumeType: EbsDeviceVolumeType.GP3,
          }),
        },
      ],
    });
    const egressReady = vpc.privateSubnets.map((subnet) => subnet.internetConnectivityEstablished);
    instance.node.addDependency(...egressReady);

    const release = new CfnAssociation(this, 'ApiRelease', {
      name: 'AWS-RunShellScript',
      targets: [{ key: 'InstanceIds', values: [instance.instanceId] }],
      parameters: {
        commands: deployCommands({
          AWS_DEFAULT_REGION: this.region,
          API_IMAGE: apiImage.imageUri,
          MIGRATE_IMAGE: migrateImage.imageUri,
          DATABASE_HOST: database.dbInstanceEndpointAddress,
          DATABASE_CA,
          DATABASE_USER: DATABASE.user,
          DATABASE_NAME: DATABASE.name,
          PARAMETER_PATH: config.PARAMETER_PATH,
          GATEWAY_BASE_URL: config.GATEWAY_BASE_URL,
          WEB_ORIGIN: `https://${config.WEB_DOMAIN}`,
          SENTRY_DSN: config.API_SENTRY_DSN,
          SENTRY_RELEASE: config.SENTRY_RELEASE,
          LOG_GROUP: logGroup.logGroupName,
        }),
        executionTimeout: [String(DEPLOY_TIMEOUT.toSeconds())],
      },
      waitForSuccessTimeoutSeconds: DEPLOY_TIMEOUT.toSeconds(),
    });
    release.node.addDependency(instance, role, database, apiSecurityGroup);

    const distribution = new Distribution(this, 'ApiDistribution', {
      domainNames: [config.API_DOMAIN],
      certificate: Certificate.fromCertificateArn(this, 'Certificate', config.CERTIFICATE_ARN),
      httpVersion: HttpVersion.HTTP2_AND_3,
      priceClass: PriceClass.PRICE_CLASS_ALL,
      defaultBehavior: {
        origin: VpcOrigin.withEc2Instance(instance, {
          protocolPolicy: OriginProtocolPolicy.HTTP_ONLY,
          httpPort: API_PORT,
        }),
        allowedMethods: AllowedMethods.ALLOW_ALL,
        cachePolicy: CachePolicy.CACHING_DISABLED,
        originRequestPolicy: OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
        viewerProtocolPolicy: ViewerProtocolPolicy.HTTPS_ONLY,
      },
    });

    new CfnOutput(this, 'ApiDnsTarget', { value: distribution.distributionDomainName });
    new CfnOutput(this, 'ApiInstanceId', { value: instance.instanceId });
  }

  private createNetwork(config: InfraConfig, machineImage: IMachineImage): Vpc {
    const nat = NatProvider.instanceV2({
      instanceType: MICRO,
      machineImage,
      associatePublicIpAddress: true,
      defaultAllowedTraffic: NatTrafficDirection.OUTBOUND_ONLY,
    });
    const vpc = new Vpc(this, 'Vpc', {
      ipAddresses: IpAddresses.cidr('10.20.0.0/16'),
      availabilityZones: config.AVAILABILITY_ZONES,
      natGatewayProvider: nat,
      natGateways: 1,
      subnetConfiguration: [
        { name: 'public', subnetType: SubnetType.PUBLIC, cidrMask: 24, mapPublicIpOnLaunch: false },
        { name: 'api', subnetType: SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
        { name: 'database', subnetType: SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });
    nat.connections.allowFrom(Peer.ipv4(vpc.vpcCidrBlock), Port.HTTPS, 'Private subnets');
    return vpc;
  }

  private createDatabase(vpc: Vpc, config: InfraConfig): DatabaseInstance {
    return new DatabaseInstance(this, 'Database', {
      engine: DatabaseInstanceEngine.postgres({ version: PostgresEngineVersion.of('18', '18') }),
      instanceType: MICRO,
      vpc,
      vpcSubnets: { subnetType: SubnetType.PRIVATE_ISOLATED },
      publiclyAccessible: false,
      caCertificate: CaCertificate.RDS_CA_RSA2048_G1,
      databaseName: DATABASE.name,
      credentials: Credentials.fromPassword(
        DATABASE.user,
        SecretValue.ssmSecure(`${config.PARAMETER_PATH}/DATABASE_PASSWORD`),
      ),
      allocatedStorage: 20,
      storageType: StorageType.GP3,
      storageEncrypted: true,
      backupRetention: Duration.days(1),
      removalPolicy: RemovalPolicy.SNAPSHOT,
    });
  }

  private createImage(id: string, target: string): DockerImageAsset {
    return new DockerImageAsset(this, id, {
      directory: REPOSITORY_ROOT,
      file: 'apps/api/Dockerfile',
      target,
      platform: Platform.LINUX_ARM64,
      ignoreMode: IgnoreMode.DOCKER,
    });
  }
}
