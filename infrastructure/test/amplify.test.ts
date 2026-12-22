import * as cdk from 'aws-cdk-lib/core';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Amplify, MIGRATIONS_DIRECTORY } from '../lib/constructs/amplify';
import { dev } from '../config';

function synthAmplifyTemplate(): Template {
  const app = new cdk.App();
  const stack = new cdk.Stack(app, 'TestStack');
  const table = new dynamodb.TableV2(stack, 'Table', {
    partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
  });
  new Amplify(stack, 'Amplify', {
    config: dev,
    resourceCmnName: 'test',
    table,
  });
  return Template.fromStack(stack);
}

describe('Amplify コンストラクト', () => {
  const template = synthAmplifyTemplate();

  test('App は環境ごとに別名で作成する(アプリ名-環境名)', () => {
    template.hasResourceProperties('AWS::AmplifyGen3::App', {
      AppName: 'test',
    });
  });

  test('マイグレーションのディレクトリ名は migrations', () => {
    expect(MIGRATIONS_DIRECTORY).toBe('migrations');
  });

  test('CfnApp にバックエンド(migrationsDirectory)が設定される', () => {
    template.hasResourceProperties('AWS::AmplifyGen3::App', {
      Backend: { MigrationsDirectory: 'migrations' },
    });
  });

  test('DB の設定は指定しない(既定値を使う)', () => {
    const apps = template.findResources('AWS::AmplifyGen3::App');
    for (const app of Object.values(apps)) {
      expect(app.Properties.ProductionEnvironment.Backend).toBeUndefined();
      expect(app.Properties.PreviewEnvironment.Backend).toBeUndefined();
    }
  });

  test.each(['ProductionEnvironment', 'PreviewEnvironment'])(
    '%s の権限モードは FULL で、環境変数は統合から渡す',
    (envKey) => {
      template.hasResourceProperties('AWS::AmplifyGen3::App', {
        [envKey]: { EnvironmentRolePermissionMode: 'FULL' },
      });
    },
  );

  test('DynamoDB をカスタム統合として定義し、TABLE_NAME を提供する', () => {
    template.hasResourceProperties('AWS::AmplifyGen3::IntegrationConfiguration', {
      IntegrationTypeId: 'custom',
      ResourceConfiguration: { Custom: { ResourceArn: Match.anyValue() } },
      EnvironmentVariables: [
        { Key: 'TABLE_NAME', Type: 'PLAINTEXT', Value: Match.anyValue() },
      ],
    });
  });

  test('統合を本番・プレビュー両方の環境に接続する', () => {
    template.resourceCountIs('AWS::AmplifyGen3::IntegrationConnection', 2);
    template.hasResourceProperties('AWS::AmplifyGen3::IntegrationConnection', {
      EnvironmentArn: { 'Fn::GetAtt': [Match.stringLikeRegexp('AmplifyApp'), 'ProductionEnvironment.EnvironmentArn'] },
    });
    template.hasResourceProperties('AWS::AmplifyGen3::IntegrationConnection', {
      EnvironmentArn: { 'Fn::GetAtt': [Match.stringLikeRegexp('AmplifyApp'), 'PreviewEnvironment.EnvironmentArn'] },
    });
  });

  test('環境ロールに PostgreSQL への接続権限がある', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Sid: 'BackendConnect', Action: 'amplifygen3:Connect' }),
          Match.objectLike({ Sid: 'BackendDatabaseToken', Action: 'signin:CreateOAuth2Token' }),
        ]),
      },
    });
  });
});
