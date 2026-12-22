import * as fs from 'fs';
import * as path from 'path';
import { MIGRATIONS_DIRECTORY } from '../amplify';

const BUILD_OUTPUT_DIRECTORY = '.amplify';

/**
 * Amplify へデプロイする zip の中身を outputDir に作る。
 *
 * - `<frontendDir>/.amplify/` の中身を outputDir のルートに置く(deployment-manifest.json がルートに来る)
 * - `<frontendDir>/<migrationsDir>/` があれば outputDir/<migrationsDir>/ に置く。
 *   zip をそのまま渡す prebuilt デプロイでは、マイグレーションは zip のルートに必要なため
 */
export function stageArtifact(
  frontendDir: string,
  outputDir: string,
  migrationsDir: string = MIGRATIONS_DIRECTORY,
): void {
  const buildOutput = path.join(frontendDir, BUILD_OUTPUT_DIRECTORY);
  if (!fs.existsSync(buildOutput)) {
    throw new Error(
      `${buildOutput} が見つかりません。先に npx @aws-amplifygen3/adapter-nextjs build を実行してください`,
    );
  }
  fs.cpSync(buildOutput, outputDir, { recursive: true });

  const migrations = path.join(frontendDir, migrationsDir);
  if (fs.existsSync(migrations)) {
    fs.cpSync(migrations, path.join(outputDir, migrationsDir), { recursive: true });
  }
}
