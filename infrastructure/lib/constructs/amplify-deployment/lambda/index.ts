import { createHash } from 'node:crypto';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  AmplifyGen3Client,
  CreateDeploymentCommand,
  CreateSourceUploadCommand,
  GetDeploymentCommand,
} from '@aws-sdk/client-amplifygen3';
import type { CdkCustomResourceEvent } from 'aws-lambda';
import { summarizeMigration } from './migration-summary';

const amplify = new AmplifyGen3Client({});
const s3 = new S3Client({});

const POLL_INTERVAL_MS = 5000;
const TERMINAL_FAILURES = ['FAILED', 'CANCELLED', 'EXPIRED'];

export const handler = async (event: CdkCustomResourceEvent) => {
  // スタック削除時はデプロイ済みのものに触らない
  if (event.RequestType === 'Delete') {
    return { PhysicalResourceId: event.PhysicalResourceId };
  }

  const { AppName, EnvironmentName, S3Bucket, S3Key } = event.ResourceProperties;
  const physicalResourceId = `${AppName}-${EnvironmentName}-deployment`;

  // 1. S3 から zip を取得
  const obj = await s3.send(new GetObjectCommand({ Bucket: S3Bucket, Key: S3Key }));
  const zip = Buffer.from(await obj.Body!.transformToByteArray());

  // 2. ソースアップロードを作成し、署名付き URL へ zip を PUT
  // ※ Digest の形式は公式ドキュメントに記載がないため、SHA-256 の base64 と仮定している
  const digest = createHash('sha256').update(zip).digest('base64');
  const upload = await amplify.send(new CreateSourceUploadCommand({ ZipUpload: { Digest: digest } }));

  const putRes = await fetch(upload.ZipUpload!.UploadUrl!, {
    method: 'PUT',
    // 署名付き URL は content-type と x-amz-checksum-sha256 を署名対象にしているため、同じ値を送る
    headers: {
      'Content-Type': 'application/zip',
      'x-amz-checksum-sha256': digest,
    },
    body: zip,
  });
  if (!putRes.ok) {
    throw new Error(`Source upload failed: ${putRes.status} ${await putRes.text()}`);
  }

  // 3. デプロイを作成
  const deployment = await amplify.send(new CreateDeploymentCommand({
    AppName,
    EnvironmentName,
    SourceConfig: {
      ManualUploadSource: {
        SourceUploadId: upload.SourceUploadId!,
        // ビルド済みの静的ファイルをそのままデプロイする(Amplify 側でビルドしない)
        SourceType: 'PREBUILT_ARTIFACT',
      },
    },
  }));
  const deploymentId = deployment.DeploymentId!;

  // 4. 完了までポーリング
  while (true) {
    const res = await amplify.send(new GetDeploymentCommand({
      AppName,
      EnvironmentName,
      DeploymentId: deploymentId,
    }));
    if (res.Status === 'SUCCEEDED') {
      const migration = summarizeMigration(res);
      console.log(`Deployment ${deploymentId} succeeded. migration=${JSON.stringify(migration)}`);
      return {
        PhysicalResourceId: physicalResourceId,
        Data: { DeploymentId: deploymentId, Status: res.Status, ...migration },
      };
    }
    if (res.Status && TERMINAL_FAILURES.includes(res.Status)) {
      const migration = summarizeMigration(res);
      console.log(`Deployment ${deploymentId} failed. migration=${JSON.stringify(migration)}`);
      throw new Error(
        `Amplify Gen3 deployment ${deploymentId} ended with status ${res.Status}` +
        ` (migration: ${migration.MigrationStatus}): ` +
        `${res.StatusReasonCode ?? 'UNKNOWN'} ${res.StatusReason ?? ''} ` +
        `steps=${JSON.stringify(res.Steps ?? {})}`,
      );
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
};
