import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const year = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric' });

export function nextVersion(current, kind, instant) {
  if (!['patch', 'minor'].includes(kind)) throw new Error('用法：node version.mjs [patch|minor]');
  if (typeof current !== 'string' || !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(current)) {
    throw new Error('版本号须为三段非负整数，不能带前导零。');
  }
  const parts = current.split('.').map(Number);
  const [major, minor, patch] = parts;
  if (instant === undefined) throw new Error('缺少发布时间。');
  const target = Number(year.format(instant)) - 2026;
  if (target < major) throw new Error('上海年份早于当前版本，拒绝回退。');
  const next = target > major ? [target, 0, 1]
    : kind === 'minor' ? [major, minor + 1, 0] : [major, minor, patch + 1];
  if ([...parts, ...next].some(n => n > 65535)) throw new Error('Chrome 版本号每段不能超过 65535。');
  return next.join('.');
}

function main(kind = 'patch', ...extra) {
  if (extra.length) throw new Error('用法：node version.mjs [patch|minor]');
  const files = ['extension/manifest.json', 'package.json', 'package-lock.json'].map(name => {
    const path = new URL(name, import.meta.url);
    const raw = readFileSync(path, 'utf8');
    return { path, raw, data: JSON.parse(raw) };
  });
  const records = [...files.map(file => file.data), files[2].data.packages?.['']];
  const current = records[0].version;
  if (records.some(record => record?.version !== current)) throw new Error('各文件版本号不一致，未写入。');
  const next = nextVersion(current, kind, Date.now());
  for (const record of records) record.version = next;
  const written = [];
  try {
    for (const file of files) {
      written.push(file);
      writeFileSync(file.path, JSON.stringify(file.data, null, 2) + '\n');
    }
  } catch (error) {
    for (const file of written.reverse()) {
      try { writeFileSync(file.path, file.raw); }
      catch { console.error('请检查版本文件：', file.path.pathname); }
    }
    throw error;
  }
  console.log(current + ' → ' + next);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(...process.argv.slice(2));
}
