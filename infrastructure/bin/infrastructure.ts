#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { InfrastructureStage } from '../lib/stages/infrastructure-stage';
import { dev } from '../config'

const app = new cdk.App();

new InfrastructureStage(app, 'Dev', {config: dev});
