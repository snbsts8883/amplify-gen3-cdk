import type { GetDeploymentCommandOutput } from '@aws-sdk/client-amplifygen3';

// カスタムリソースの Data に入れるため、値はすべて文字列にする
export interface MigrationSummary {
  MigrationStatus: string;
  AppliedMigrations: string;
  SkippedMigrations: string;
}

/**
 * GetDeployment のレスポンスから、マイグレーションの適用結果を要約する。
 * バックエンドが無いなど Steps.Migration が無い場合は MigrationStatus を 'NONE' にする。
 */
export function summarizeMigration(res: GetDeploymentCommandOutput): MigrationSummary {
  const migration = res.Steps?.Migration;
  if (!migration) {
    return { MigrationStatus: 'NONE', AppliedMigrations: '', SkippedMigrations: '' };
  }
  return {
    MigrationStatus: migration.Status ?? 'UNKNOWN',
    AppliedMigrations: (migration.AppliedMigrationNames ?? []).join(','),
    SkippedMigrations: (migration.SkippedMigrationNames ?? []).join(','),
  };
}
