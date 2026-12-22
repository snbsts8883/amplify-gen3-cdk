import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

// Amplify のバックエンド(PostgreSQL)へサーバー側からアクセスする。
// DynamoDB と同じく、実行環境の認証情報(Amplify の環境ロール)で署名したリクエストを送る。
// この場合のデータベースロールは service_role で、RLS は適用されない。
// AMPLIFY_BACKEND_URL は、デプロイ時は環境、ローカルでは `aws amplifygen3 local run` が設定する。

export type Note = {
  id: number;
  body: string;
  created_at: string;
};

function client() {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) {
    throw new Error("AMPLIFY_BACKEND_URL is not set");
  }
  return createClient(url, {
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}

export function isBackendConfigured(): boolean {
  return Boolean(process.env.AMPLIFY_BACKEND_URL);
}

export async function listNotes(): Promise<Note[]> {
  const { data, error } = await client()
    .from("notes")
    .select("id, body, created_at")
    .order("id", { ascending: false });
  if (error) throw new Error(`notes の取得に失敗しました: ${error.message}`);
  return (data ?? []) as Note[];
}

export async function insertNote(body: string): Promise<void> {
  const { error } = await client().from("notes").insert({ body });
  if (error) throw new Error(`notes の追加に失敗しました: ${error.message}`);
}
