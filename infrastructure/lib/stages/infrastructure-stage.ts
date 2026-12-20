import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import { InfrastructureStack } from '../stacks/infrastructure-stack';
import { ConfigProps } from '../../config';

export interface InfrastructureStackProps extends cdk.StageProps {
  config: ConfigProps
}

export class InfrastructureStage extends cdk.Stage {
  constructor(scope: Construct, id: string, props: InfrastructureStackProps) {
    super(scope, id, props);

      const { config } = props
      new InfrastructureStack(this, 'InfrastructureStack', { config })
  }
}
