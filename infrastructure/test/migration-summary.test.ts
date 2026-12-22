import type { GetDeploymentCommandOutput } from '@aws-sdk/client-amplifygen3';
import { summarizeMigration } from '../lib/constructs/amplify-deployment/lambda/migration-summary';

// テストに必要なフィールドだけを持つレスポンスを作る
function response(steps: GetDeploymentCommandOutput['Steps']): GetDeploymentCommandOutput {
  return { Steps: steps } as GetDeploymentCommandOutput;
}

describe('summarizeMigration', () => {
  test('適用したマイグレーションをカンマ区切りで返す', () => {
    const res = response({
      Migration: {
        Status: 'SUCCEEDED',
        AppliedMigrationNames: ['20261220111237_create_notes', '20261221000000_add_tags'],
        SkippedMigrationNames: [],
      },
    });

    expect(summarizeMigration(res)).toEqual({
      MigrationStatus: 'SUCCEEDED',
      AppliedMigrations: '20261220111237_create_notes,20261221000000_add_tags',
      SkippedMigrations: '',
    });
  });

  test('スキップしたマイグレーションを返す', () => {
    const res = response({
      Migration: {
        Status: 'SUCCEEDED',
        SkippedMigrationNames: ['20261220111237_create_notes'],
      },
    });

    expect(summarizeMigration(res)).toEqual({
      MigrationStatus: 'SUCCEEDED',
      AppliedMigrations: '',
      SkippedMigrations: '20261220111237_create_notes',
    });
  });

  test('Steps が無いときは NONE を返す', () => {
    expect(summarizeMigration(response(undefined))).toEqual({
      MigrationStatus: 'NONE',
      AppliedMigrations: '',
      SkippedMigrations: '',
    });
  });
});
