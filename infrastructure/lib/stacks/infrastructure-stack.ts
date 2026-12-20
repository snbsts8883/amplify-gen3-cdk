import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import { ConfigProps } from '../../config';

export interface InfrastructureStackProps extends cdk.StackProps {
  config: ConfigProps
}

export class InfrastructureStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: InfrastructureStackProps) {
    super(scope, id, props);

    const { config } = props
    const resourceCmnName = `${config.applicationName}-${config.environmentName}`
    // The code that defines your stack goes here

    // example resource
    // const queue = new sqs.Queue(this, 'InfrastructureQueue', {
    //   visibilityTimeout: cdk.Duration.seconds(300)
    // });
  }
}
