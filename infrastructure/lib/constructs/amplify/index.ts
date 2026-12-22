import * as cdk from 'aws-cdk-lib/core';
import { Validations } from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as amplifygen3 from 'aws-cdk-lib/aws-amplifygen3'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb'
import { ConfigProps } from '../../../config';

// マイグレーションの置き場所。デプロイ用 zip のルートからのパスで、
// frontend/ 直下のディレクトリ名と一致させる(zip 作成時にも同じ名前でコピーする)
export const MIGRATIONS_DIRECTORY = 'migrations'

export interface AmplifyProps  {
  config: ConfigProps
  resourceCmnName: string
  table: dynamodb.ITableV2
}

export class Amplify extends Construct {
  public readonly app: amplifygen3.CfnApp

  constructor(scope: Construct, id: string, props: AmplifyProps) {
    super(scope, id);

    const { config, resourceCmnName, table } = props

    const amplifyEnvironmentRole = new iam.Role(this, "AmplifyEnvironmentRole", {
      roleName: `${resourceCmnName}-amplify-environment-role`,
      assumedBy: new iam.ServicePrincipal('amplifygen3.amazonaws.com'),
    })


    // Next.js のサーバーコードは環境ロールの権限で DynamoDB にアクセスする
    table.grantReadWriteData(amplifyEnvironmentRole)

    // Next.js のサーバーコードが、環境ロールで署名したリクエストで Amplify の PostgreSQL にアクセスする。
    // (service_role として扱われる。ブラウザには公開しない)
    amplifyEnvironmentRole.addToPolicy(new iam.PolicyStatement({
      sid: 'BackendConnect',
      actions: ['amplifygen3:Connect'],
      resources: [cdk.Stack.of(this).formatArn({
        service: 'amplifygen3',
        resource: 'app',
        resourceName: `${config.applicationName}/environment/*/branch/*`,
        arnFormat: cdk.ArnFormat.SLASH_RESOURCE_NAME,
      })],
    }))
    amplifyEnvironmentRole.addToPolicy(new iam.PolicyStatement({
      sid: 'BackendDatabaseToken',
      actions: ['signin:CreateOAuth2Token'],
      resources: ['arn:aws:signin:*:*:service-principal/amplifygen3.amazonaws.com'],
    }))

    // DynamoDB には Amplify のファーストパーティ統合がないため、カスタム統合で接続する。
    // カスタム統合は権限を付与せず、FULL モードの環境にしか接続できない。
    // SCOPED(既定)ではセッションポリシーで DynamoDB へのアクセスが拒否される
    const environmentProps: amplifygen3.CfnApp.PrescribedEnvironmentProperty = {
      environmentRoleArn: amplifyEnvironmentRole.roleArn,
      environmentRolePermissionMode: 'FULL',
    }

    const amplifyApp = new amplifygen3.CfnApp(this, "AmplifyApp", {
      appName: config.applicationName,
      // Postgres バックエンドを有効にする。DB のキャパシティ・バックアップは既定値。
      // 注意: このプロパティを外すとバックエンドとデータ(全環境)が削除される
      backend: {
        migrationsDirectory: MIGRATIONS_DIRECTORY,
      },
      productionEnvironment: environmentProps,
      previewEnvironment: environmentProps,
    })


    // DynamoDB テーブルをカスタム統合として定義し、本番・プレビュー両環境に接続する。
    // TABLE_NAME は統合が環境変数として提供する(ビルドとサーバーコードから参照できる)
    const tableIntegration = new amplifygen3.CfnIntegrationConfiguration(this, "TableIntegration", {
      integrationName: `${resourceCmnName}-table`,
      integrationTypeId: 'custom',
      resourceConfiguration: {
        custom: { resourceArn: table.tableArn },
      },
      environmentVariables: [{
        key: 'TABLE_NAME',
        type: 'PLAINTEXT',
        value: table.tableName,
      }],
    })

    const environmentArns = {
      Production: amplifyApp.attrProductionEnvironmentEnvironmentArn,
      Preview: amplifyApp.attrPreviewEnvironmentEnvironmentArn,
    }
    for (const [name, environmentArn] of Object.entries(environmentArns)) {
      new amplifygen3.CfnIntegrationConnection(this, `TableIntegrationConnection${name}`, {
        integrationArn: tableIntegration.attrIntegrationArn,
        environmentArn,
      })
    }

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
