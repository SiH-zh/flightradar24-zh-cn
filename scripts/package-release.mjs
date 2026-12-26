import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(SCRIPT_DIR, '..');
const PKG_PATH = path.join(WORKSPACE, 'package.json');
const USERSCRIPT_SRC = path.join(WORKSPACE, 'flightradar24-zh-cn.user.js');

const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
const version = pkg.version;
if (!version || typeof version !== 'string') {
  throw new Error('package.json 缺少有效的 version 字段');
}

const scriptContent = fs.readFileSync(USERSCRIPT_SRC, 'utf8');
const verMatch = scriptContent.match(/^\/\/\s*@version\s+(\S+)/m);
if (!verMatch || verMatch[1] !== version) {
  throw new Error(
    `脚本 @version (${verMatch ? verMatch[1] : '缺失'}) 与 package.json version (${version}) 不一致，请先运行 npm run check`
  );
}

const distDir = path.join(WORKSPACE, 'dist', `v${version}`);
const bundleRoot = path.join(distDir, '_bundle');
const bundleDir = path.join(bundleRoot, `flightradar24-zh-cn-v${version}`);

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(bundleDir, { recursive: true });

const versionedScriptName = `flightradar24-zh-cn-v${version}.user.js`;
const versionedScriptPath = path.join(distDir, versionedScriptName);
fs.copyFileSync(USERSCRIPT_SRC, versionedScriptPath);

// 组装归档包内容
fs.copyFileSync(USERSCRIPT_SRC, path.join(bundleDir, versionedScriptName));
for (const docFile of ['README.md', 'CHANGELOG.md', 'LICENSE', 'LICENSE.zh-CN']) {
  const src = path.join(WORKSPACE, docFile);
  if (!fs.existsSync(src)) {
    throw new Error(`缺少发布包必需文件：${docFile}`);
  }
  fs.copyFileSync(src, path.join(bundleDir, docFile));
}

const zipName = `flightradar24-zh-cn-v${version}.zip`;
const zipPath = path.join(distDir, zipName);

if (process.platform === 'win32') {
  const esc = (p) => p.replace(/'/g, "''");
  execFileSync(
    'pwsh',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -LiteralPath '${esc(bundleDir)}' -DestinationPath '${esc(zipPath)}' -Force`
    ],
    { stdio: 'inherit' }
  );
} else {
  execFileSync('zip', ['-r', '-q', zipPath, `flightradar24-zh-cn-v${version}`], {
    cwd: bundleRoot,
    stdio: 'inherit'
  });
}

fs.rmSync(bundleRoot, { recursive: true, force: true });

function sha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const artifacts = [versionedScriptName, zipName];
const sumsLines = artifacts.map((name) => `${sha256(path.join(distDir, name))}  ${name}`);
const sumsPath = path.join(distDir, 'SHA256SUMS.txt');
fs.writeFileSync(sumsPath, sumsLines.join('\n') + '\n', 'utf8');

console.log(`Release bundle ready: ${distDir}`);
for (const name of [...artifacts, 'SHA256SUMS.txt']) {
  const full = path.join(distDir, name);
  const sizeKB = (fs.statSync(full).size / 1024).toFixed(1);
  console.log(`  - ${name} (${sizeKB} KB)`);
}
console.log('SHA-256:');
for (const line of sumsLines) {
  console.log(`  ${line}`);
}
