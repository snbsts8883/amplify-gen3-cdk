import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb'

export interface DatabaseProps {
  resourceCmnName: string
}

export class Database extends Construct {
  public readonly table: dynamodb.TableV2

  constructor(scope: Construct, id: string, props: DatabaseProps) {
    super(scope, id);

    const { resourceCmnName } = props

    this.table = new dynamodb.TableV2(this, 'ItemsTable', {
      tableName: `${resourceCmnName}-items`,
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      // 開発用。本番ではデータを残すため RETAIN にする
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
  }
}
