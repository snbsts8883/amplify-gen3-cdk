import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import { ConfigProps } from '../../config';
import { Amplify } from '../constructs/amplify';
import { AmplifyDeployment } from '../constructs/amplify-deployment';

export interface InfrastructureStackProps extends cdk.StackProps {
  config: ConfigProps
}

export class InfrastructureStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: InfrastructureStackProps) {
    super(scope, id, props);

    const { config } = props
    const resourceCmnName = `${config.applicationName}-${config.environmentName}`

    const amplify = new Amplify(this, "Amplify", {
      config,
      resourceCmnName
    })

    new AmplifyDeployment(this, "AmplifyDeployment", {
      config,
      resourceCmnName,
      amplifyApp: amplify.app
    })
  }
}
