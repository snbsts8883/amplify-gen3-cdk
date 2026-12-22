-- create notes
--
-- サンプルテーブル: ログイン不要のメモ。
-- アクセスはサーバーコードが IAM ロールで署名したリクエスト(service_role)だけで行う。
--   - RLS を有効にし、ポリシーも grant も付けない。anon / authenticated(公開キーを持つブラウザ)からは読み書きできない
--   - service_role は RLS をバイパスする
-- 参考: https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.html
create table public.notes (
  id         bigint generated always as identity primary key,
  body       text not null,
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;
