import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";

// サーバー側でのみ使う。認証情報は実行環境(Amplify の環境ロール / ローカルの AWS プロファイル)から取得する
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export type Item = {
  id: string;
  title: string;
  createdAt: string;
};

function tableName(): string {
  const name = process.env.TABLE_NAME;
  if (!name) {
    throw new Error("TABLE_NAME is not set");
  }
  return name;
}

// ページネーションは考慮しない(1MB を超える分は返らない)
export async function listItems(): Promise<Item[]> {
  const res = await client.send(new ScanCommand({ TableName: tableName() }));
  const items = (res.Items ?? []) as Item[];
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function putItem(title: string): Promise<Item> {
  const item: Item = {
    id: crypto.randomUUID(),
    title,
    createdAt: new Date().toISOString(),
  };
  await client.send(new PutCommand({ TableName: tableName(), Item: item }));
  return item;
}
