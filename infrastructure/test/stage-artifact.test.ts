import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { stageArtifact } from '../lib/constructs/amplify-deployment/stage-artifact';

describe('stageArtifact', () => {
  let root: string;
  let frontendDir: string;
  let outputDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-artifact-'));
    frontendDir = path.join(root, 'frontend');
    outputDir = path.join(root, 'out');
    fs.mkdirSync(frontendDir);
    fs.mkdirSync(outputDir);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function writeFile(relativePath: string, content: string) {
    const file = path.join(frontendDir, relativePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }

  test('.amplify の中身をルートに、migrations を migrations/ にコピーする', () => {
    writeFile('.amplify/deployment-manifest.json', '{"version":1}');
    writeFile('.amplify/static/index.html', '<html></html>');
    writeFile('migrations/20260101000000_x.sql', 'select 1;');

    stageArtifact(frontendDir, outputDir);

    expect(fs.readFileSync(path.join(outputDir, 'deployment-manifest.json'), 'utf8')).toBe('{"version":1}');
    expect(fs.existsSync(path.join(outputDir, 'static/index.html'))).toBe(true);
    expect(fs.readFileSync(path.join(outputDir, 'migrations/20260101000000_x.sql'), 'utf8')).toBe('select 1;');
    // .amplify ディレクトリそのものは作らない
    expect(fs.existsSync(path.join(outputDir, '.amplify'))).toBe(false);
  });

  test('migrations が無くても成功する', () => {
    writeFile('.amplify/deployment-manifest.json', '{}');

    expect(() => stageArtifact(frontendDir, outputDir)).not.toThrow();
    expect(fs.existsSync(path.join(outputDir, 'deployment-manifest.json'))).toBe(true);
    expect(fs.existsSync(path.join(outputDir, 'migrations'))).toBe(false);
  });

  test('.amplify が無いと分かりやすいエラーになる', () => {
    expect(() => stageArtifact(frontendDir, outputDir)).toThrow(/\.amplify/);
  });
});
