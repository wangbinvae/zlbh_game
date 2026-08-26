import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const verifiedAt = args.indexOf('--verified-by');
const verifiedBy = verifiedAt >= 0 ? args[verifiedAt + 1]?.trim() : '';

if (!verifiedBy || args.length !== 2 || verifiedAt < 0) {
  console.error('Usage: npm run context:sync -- --verified-by "<验证证据>"');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const statePath = join(root, 'product-context', 'current-state.md');
const requirementsPath = join(root, 'product-context', 'requirements', 'active.md');
const snapshotPath = join(root, 'product-context', 'snapshots', 'chatgpt', 'latest.md');

for (const path of [statePath, requirementsPath]) {
  if (!existsSync(path)) {
    console.error(`Missing required context file: ${path}`);
    process.exit(1);
  }
}

const snapshot = [
  '# ChatGPT 项目快照',
  '',
  '这是供下一轮 ChatGPT 讨论读取的派生摘要，不替代代码、测试或正式项目文档。',
  '',
  '## 当前状态',
  readFileSync(statePath, 'utf8').trim(),
  '',
  '## 当前有效需求',
  readFileSync(requirementsPath, 'utf8').trim(),
  '',
  '## 本次验证',
  `- ${verifiedBy}`,
  '',
].join('\n');

mkdirSync(dirname(snapshotPath), { recursive: true });
writeFileSync(snapshotPath, snapshot, 'utf8');
console.log('Updated product-context/snapshots/chatgpt/latest.md');
