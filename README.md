# amplify-gen3-cdk

AWS CDK で AWS Amplify Gen 3(`AWS::AmplifyGen3::*`)をデプロイするサンプルです。
Next.js のアプリから、DynamoDB と Amplify の PostgreSQL の両方に読み書きします。

## 構成

```
.
├── frontend/         Next.js アプリ(Amplify Gen 3 アダプターでビルド)
│   ├── migrations/   PostgreSQL のマイグレーション(SQL)
│   └── amplify.jsonc ローカル開発用の Amplify 設定
└── infrastructure/   AWS CDK(TypeScript)
    ├── config/       環境ごとの設定(アプリ名、環境名)
    └── lib/constructs/
        ├── database/            DynamoDB テーブル
        ├── amplify/             Amplify App、環境ロール、統合
        └── amplify-deployment/  フロントエンドのビルドとデプロイ(カスタムリソース)
```

## 作成されるリソース

リソース名は `<applicationName>-<environmentName>`(`dev` なら `amplify-gen3-sample-dev`)です。環境ごとに別の App が作られます。

| リソース | 内容 |
|---|---|
| DynamoDB テーブル | `<名前>-items`。パーティションキーは `id`(文字列)、オンデマンド課金 |
| IAM ロール | Amplify の環境ロール。DynamoDB の読み書きと、PostgreSQL への接続(`amplifygen3:Connect`)を許可 |
| `AWS::AmplifyGen3::App` | production と preview の2環境(preview は CloudFormation の必須項目)。Postgres バックエンドを有効化。権限モードは両方 `FULL` |
| `AWS::AmplifyGen3::IntegrationConfiguration` | DynamoDB をカスタム統合として定義し、`TABLE_NAME` を環境変数で提供 |
| `AWS::AmplifyGen3::IntegrationConnection` | 上の統合を production に接続 |
| カスタムリソース + Lambda | ビルド済みのフロントエンドを Amplify にアップロードし、デプロイの完了まで待つ |

### DynamoDB へのアクセス

DynamoDB には Amplify のファーストパーティ統合がないため、カスタム統合で `TABLE_NAME` を渡します。
カスタム統合は権限を付与しないので、環境の権限モードを `FULL` にし、環境ロールに `table.grantReadWriteData` で権限を付けています。

### PostgreSQL へのアクセス

- アプリのサーバーコードが、環境ロールの認証情報で署名したリクエストを送ります(`frontend/src/lib/backend.ts`)。
- このリクエストは `service_role` として扱われ、RLS は適用されません。
- ログインはありません。`notes` テーブルは RLS を有効にし、ポリシーも grant も付けていないので、公開キーを持つブラウザからは読み書きできません。
- 画面(Next.js のサーバー)を開ける人は、誰でもメモを読み書きできます。公開する場合は認証を付けてください。

## 前提

- Node.js 24 以上
- Docker(`cdk synth` / `cdk deploy` のアセットビルドと、ローカルのバックエンドで使用)
- AWS CLI v2(`aws amplifygen3` サブコマンドを含むもの)と、AWS の認証情報
- 画面の動作確認には、AWS の認証情報も必要です(DynamoDB へのアクセス用)

## デプロイ

```bash
cd infrastructure
npm ci
npx cdkd deploy "Dev/*"
```

- `cdk synth` / `cdk deploy` のとき、Docker コンテナ(`node:26`)内でフロントエンドをビルドします。ホストの `node_modules` は変更されません。
- ソースが変わらない限りアセットのハッシュは変わらず、再デプロイは行われません。
- マイグレーションは、デプロイ時に未適用のものが自動で適用されます。

テスト:

```bash
npm test
```

## ローカル開発

```bash
cd frontend
npm ci
aws amplifygen3 local run
```

- ローカルの Amplify バックエンド(PostgreSQL)と Next.js の開発サーバーが起動します。`AMPLIFY_BACKEND_URL` はこのコマンドが設定します。
- DynamoDB を使う場合は、`frontend/.env.local` に `TABLE_NAME=<テーブル名>` を設定し、AWS の認証情報を用意してください。
- ローカルの DB を作り直すには `aws amplifygen3 local reset --yes` を実行します。ローカルのデータはすべて消えます。

## マイグレーション

- ファイルは `frontend/migrations/` に置きます。ファイル名は `<YYYYMMDDHHMMSS>_<slug>.sql` です。
- 適用済みのファイルは、書き換えたり削除したりできません。変更は新しいファイルで行います。
- デプロイ済みの DB に適用されたマイグレーションは、後続のビルドが失敗しても元に戻りません。

## 環境を追加する

`infrastructure/config/` に設定を追加し、`bin/infrastructure.ts` で Stage を作成します。

```ts
export const stg: ConfigProps = {
  applicationName: 'amplify-gen3-sample',
  environmentName: 'stg',
}
```

## 注意

- DynamoDB テーブルの削除ポリシーは `DESTROY` です(開発用)。本番では `RETAIN` に変更してください。
- App を削除すると、バックエンドの DB とデータもすべて削除されます。
- `AWS::AmplifyGen3::*` は CloudFormation のバンドル済みスキーマにまだ含まれないため、検証(`CloudFormation-Validate::F3006`)を明示的に承認しています。
