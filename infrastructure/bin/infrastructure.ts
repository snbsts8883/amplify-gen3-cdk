#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { InfrastructureStage } from '../lib/stages/infrastructure-stage';
import { dev, stg } from '../config'

const app = new cdk.App();

new InfrastructureStage(app, 'Dev', {config: dev});
new InfrastructureStage(app, 'Stg', {config: stg});
