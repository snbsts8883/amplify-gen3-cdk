import * as cdk from 'aws-cdk-lib/core';
import { Validations } from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as amplifygen3 from 'aws-cdk-lib/aws-amplifygen3'
import * as iam from 'aws-cdk-lib/aws-iam'
import { ConfigProps } from '../../../config';

export interface AmplifyProps  {
  config: ConfigProps
  resourceCmnName: string
}

export class Amplify extends Construct {
  public readonly app: amplifygen3.CfnApp

  constructor(scope: Construct, id: string, props: AmplifyProps) {
    super(scope, id);

    const { config, resourceCmnName } = props

    const amplifyEnvironmentRole = new iam.Role(this, "AmplifyEnvironmentRole", {
      roleName: `${resourceCmnName}-amplify-environment-role`,
      assumedBy: new iam.ServicePrincipal('amplifygen3.amazonaws.com'),
    })


    const amplifyApp = new amplifygen3.CfnApp(this, "AmplifyApp", {
      appName: config.applicationName,
      productionEnvironment: {
        environmentRoleArn: amplifyEnvironmentRole.roleArn,
      },
      previewEnvironment:{
        environmentRoleArn: amplifyEnvironmentRole.roleArn,
      },
    })


    // const amplifyEnvironment = new amplifygen3.CfnEnvironment(this, "AmplifyEnvironment", {
    //   appName: config.applicationName,
    //   environmentName: config.environmentName,
    //   environmentRoleArn: amplifyEnvironmentRole.roleArn,
    //   // the properties below are optional
    //   // backend: {
    //   //   auth: auth,
    //   //     database: {
    //   //     backupRetentionDays: 123,
    //   //     maxBackendCapacityUnits: 123,
    //   //   },
    //   //   databaseLogConfig: {
    //   //   cloudWatchLogsConfig: {
    //   //     status: 'status',

    //   //     // the properties below are optional
    //   //     logGroupArn: 'logGroupArn',
    //   //     samplingRate: 123,
    //   //   },
    //   //   s3Config: {
    //   //       status: 'status',

    //   //       // the properties below are optional
    //   //       bucketArn: 'bucketArn',
    //   //       samplingRate: 123,
    //   //     },
    //   //   },
    //   // },
    //   // environmentRolePermissionMode: 'environmentRolePermissionMode',
    //   // environmentVariables: [{
    //   //   key: 'key',
    //   //   type: 'type',

    //   //   // the properties below are optional
    //   //   comment: 'comment',
    //   //   scope: 'scope',
    //   //   value: 'value',
    //   // }],
    //   // gradualRolloutConfig: {
    //   //   presetConfig: {
    //   //     preset: 'preset',
    //   //   },
    //   // },
    //   // networkConfig: {
    //   //   buildNetworkConnectorArn: 'buildNetworkConnectorArn',
    //   //   computeNetworkConnectorArn: 'computeNetworkConnectorArn',
    //   // },
    //   // sourceConfig: {
    //   //   gitSource: {
    //   //     branchMatchPatterns: ['branchMatchPatterns'],

    //   //     // the properties below are optional
    //   //     deploymentTriggerEvents: ['deploymentTriggerEvents'],
    //   //   },
    //   // },
    //   // tags: [{
    //   //   key: 'key',
    //   //   value: 'value',
    //   // }],
    //   // wafLogConfigs: [{
    //   //   cloudWatchLogsConfig: {
    //   //     status: 'status',

    //   //     // the properties below are optional
    //   //     logGroupArn: 'logGroupArn',
    //   //     samplingRate: 123,
    //   //     scope: 'scope',
    //   //   },
    //   //   s3Config: {
    //   //     status: 'status',

    //   //     // the properties below are optional
    //   //     bucketArn: 'bucketArn',
    //   //     samplingRate: 123,
    //   //     scope: 'scope',
    //   //   },
    //   // }],
    //   // web: {
    //   //   accessLogConfig: {
    //   //     cloudWatchLogsConfig: {
    //   //       status: 'status',

    //   //       // the properties below are optional
    //   //       logGroupArn: 'logGroupArn',
    //   //       samplingRate: 123,
    //   //     },
    //   //     s3Config: {
    //   //       status: 'status',

    //   //       // the properties below are optional
    //   //       bucketArn: 'bucketArn',
    //   //       samplingRate: 123,
    //   //     },
    //   //   },
    //   //   environmentAliasConfig: {
    //   //     routingMode: 'routingMode',
    //   //   },
    //   //   skewProtectionConfig: {
    //   //     cookieMaxAgeSeconds: 123,
    //   //     status: 'status',
    //   //   },
    //   // },
    // });
    this.app = amplifyApp

    Validations.of(this).acknowledge({
      id: 'CloudFormation-Validate::F3006',
      reason: 'AWS::AmplifyGen3::* is not yet in the bundled CloudFormation schemas.',
    });

  }
}
