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
        resourceName: `${resourceCmnName}/environment/*/branch/*`,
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
    const productionEnvironment: amplifygen3.CfnApp.PrescribedEnvironmentProperty = {
      environmentRoleArn: amplifyEnvironmentRole.roleArn,
      environmentRolePermissionMode: 'FULL',
    }
    // PreviewEnvironment は CloudFormation の必須プロパティのため、ロールと権限モードだけを指定する。
    // 統合の接続はしない。
    // 注意: 統合を接続した環境を SCOPED にはできない(App の更新が先に走り、接続の削除より前に失敗する)。
    // SCOPED にするには、先に接続を外すデプロイを行い、その後に権限モードを変更する(2回に分ける)
    const previewEnvironment: amplifygen3.CfnApp.PrescribedEnvironmentProperty = {
      environmentRoleArn: amplifyEnvironmentRole.roleArn,
      environmentRolePermissionMode: 'FULL',
    }

    const amplifyApp = new amplifygen3.CfnApp(this, "AmplifyApp", {
      appName: resourceCmnName,
      // Postgres バックエンドを有効にする。DB のキャパシティ・バックアップは既定値。
      // 注意: このプロパティを外すとバックエンドとデータ(全環境)が削除される
      backend: {
        migrationsDirectory: MIGRATIONS_DIRECTORY,
      },
      productionEnvironment,
      previewEnvironment,
    })


    // DynamoDB テーブルをカスタム統合として定義し、本番環境に接続する。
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

    new amplifygen3.CfnIntegrationConnection(this, "TableIntegrationConnection", {
      integrationArn: tableIntegration.attrIntegrationArn,
      environmentArn: amplifyApp.attrProductionEnvironmentEnvironmentArn,
    })

    this.app = amplifyApp

    Validations.of(this).acknowledge({
      id: 'CloudFormation-Validate::F3006',
      reason: 'AWS::AmplifyGen3::* is not yet in the bundled CloudFormation schemas.',
    });

  }
}
