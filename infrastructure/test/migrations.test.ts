import * as fs from 'fs';
import * as path from 'path';
import { MIGRATIONS_DIRECTORY } from '../lib/constructs/amplify';

const migrationsDir = path.join(__dirname, '../../frontend', MIGRATIONS_DIRECTORY);
// `aws amplifygen3 local migration create` と同じ命名: <YYYYMMDDHHMMSS>_<slug>.sql
const FILE_NAME_PATTERN = /^\d{14}_[a-z0-9_]+\.sql$/;

describe('frontend/migrations', () => {
  const files = fs.existsSync(migrationsDir)
    ? fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'))
    : [];

  test('マイグレーションが1つ以上ある', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  test.each(files)('%s の命名が規則に合う', (file) => {
    expect(file).toMatch(FILE_NAME_PATTERN);
  });

  // テーブルを作るマイグレーションは、同じファイルで RLS を有効にする
  test.each(files)('%s はテーブルを作るなら RLS を有効にしている', (file) => {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8').toLowerCase();
    if (sql.includes('create table')) {
      expect(sql).toContain('enable row level security');
    }
  });
});
