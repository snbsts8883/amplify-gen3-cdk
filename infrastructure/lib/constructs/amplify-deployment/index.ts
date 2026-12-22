import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as amplifygen3 from 'aws-cdk-lib/aws-amplifygen3'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs'
import * as s3assets from 'aws-cdk-lib/aws-s3-assets'
import * as customresources from 'aws-cdk-lib/custom-resources'
import * as path from 'path'
import { ConfigProps } from '../../../config';
import { MIGRATIONS_DIRECTORY } from '../amplify';

export interface AmplifyDeploymentProps {
  config: ConfigProps
  resourceCmnName: string
  amplifyApp: amplifygen3.CfnApp
}

export class AmplifyDeployment extends Construct {
  constructor(scope: Construct, id: string, props: AmplifyDeploymentProps) {
    super(scope, id);

    const { config, resourceCmnName, amplifyApp } = props

    // Next.js を Amplify Gen3 アダプターでビルドし、出力 (.amplify/) を zip にして
    // CDK のアセット用 S3 バケットへアップロードする
    const frontendDir = path.join(__dirname, '../../../../frontend');
    const sourceAsset = new s3assets.Asset(this, 'FrontendSourceAsset', {
      path: frontendDir,
      // アセットのハッシュはソースから計算する。ビルド成果物や依存は対象外にし、
      // ソースに変更がない限りハッシュが変わらない(=再デプロイされない)ようにする
      assetHashType: cdk.AssetHashType.SOURCE,
      exclude: ['node_modules', '.next', '.amplify'],
      bundling: {
        // Docker コンテナ内でビルドする(ローカルの Node や node_modules に依存しない)
        image: cdk.DockerImage.fromRegistry('public.ecr.aws/docker/library/node:26'),
        // コンテナ内のユーザーは HOME が無く、npm のキャッシュを書けないため /tmp に置く
        environment: { npm_config_cache: '/tmp/.npm' },
        command: [
          'bash', '-c',
          [
            // ソースはホストのフォルダをマウントしたもの。そこへ npm ci すると、ホストの node_modules が
            // Linux 用のバイナリに置き換わるため、コンテナ内の別ディレクトリにコピーしてビルドする
            'mkdir /tmp/build',
            'tar cf - --exclude=./node_modules --exclude=./.next --exclude=./.amplify . | tar xf - -C /tmp/build',
            'cd /tmp/build',
            'npm ci',
            'npx @aws-amplifygen3/adapter-nextjs build',
            // .amplify の中身と migrations/ を zip のルートに置く(migrations/ は存在するときのみ)
            'cp -R .amplify/. /asset-output/',
            `if [ -d ${MIGRATIONS_DIRECTORY} ]; then cp -R ${MIGRATIONS_DIRECTORY} /asset-output/${MIGRATIONS_DIRECTORY}; fi`,
          ].join(' && '),
        ],
      },
    });

    // S3 から zip を取得し、Amplify Gen3 へアップロード・デプロイするハンドラー
    const handler = new nodejs.NodejsFunction(this, 'DeployHandler', {
      functionName: `${resourceCmnName}-amplify-deploy`,
      entry: path.join(__dirname, 'lambda/index.ts'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_22_X,
      timeout: cdk.Duration.minutes(15),
      memorySize: 1024,
      bundling: {
        // client-s3 は Lambda ランタイムに含まれる。client-amplifygen3 は含まれないのでバンドルする
        externalModules: ['@aws-sdk/client-s3'],
      },
    });

    sourceAsset.grantRead(handler);
    handler.addToRolePolicy(new iam.PolicyStatement({
      actions: [
        'amplifygen3:CreateSourceUpload',
        'amplifygen3:CreateDeployment',
        'amplifygen3:GetDeployment',
      ],
      resources: ['*'],
    }));

    const provider = new customresources.Provider(this, 'DeployProvider', {
      onEventHandler: handler,
    });

    // zip のハッシュ(S3Key)が変わったときだけプロパティが変わり、再デプロイされる
    const deployment = new cdk.CustomResource(this, 'AmplifyDeploymentResource', {
      serviceToken: provider.serviceToken,
      properties: {
        AppName: resourceCmnName,
        EnvironmentName: amplifyApp.attrProductionEnvironmentEnvironmentName,
        S3Bucket: sourceAsset.s3BucketName,
        S3Key: sourceAsset.s3ObjectKey,
      },
    });
    deployment.node.addDependency(amplifyApp);
  }
}
