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

export interface AmplifyDeploymentProps {
  config: ConfigProps
  resourceCmnName: string
  amplifyApp: amplifygen3.CfnApp
}

export class AmplifyDeployment extends Construct {
  constructor(scope: Construct, id: string, props: AmplifyDeploymentProps) {
    super(scope, id);

    const { config, resourceCmnName, amplifyApp } = props

    // frontend ディレクトリを zip に固めて、CDK のアセット用 S3 バケットへアップロードする
    const sourceAsset = new s3assets.Asset(this, 'FrontendSourceAsset', {
      path: path.join(__dirname, '../../../../frontend'),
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
        AppName: config.applicationName,
        EnvironmentName: amplifyApp.attrProductionEnvironmentEnvironmentName,
        S3Bucket: sourceAsset.s3BucketName,
        S3Key: sourceAsset.s3ObjectKey,
      },
    });
    deployment.node.addDependency(amplifyApp);
  }
}
