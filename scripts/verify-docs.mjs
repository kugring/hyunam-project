import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXTERNAL_TARGET = /^(?:https?:\/\/|mailto:|tel:|#)/i;

function walkMarkdown(directory) {
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) return walkMarkdown(target);
    return entry.isFile() && extname(entry.name) === '.md' ? [target] : [];
  });
}

export function collectMarkdownFiles(repositoryRoot) {
  return [
    ...walkMarkdown(join(repositoryRoot, 'docs')),
    join(repositoryRoot, 'AGENTS.md'),
    join(repositoryRoot, 'CLAUDE.md'),
  ].filter(existsSync);
}

export function verifyMarkdownFiles(files) {
  const issues = [];
  let relativeLinkCount = 0;

  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    const fenceCount = (content.match(/^```/gm) ?? []).length;
    if (fenceCount % 2 !== 0) {
      issues.push(`${file}: 닫히지 않은 code fence (${fenceCount}개)`);
    }

    for (const match of content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      let target = match[1].trim().replace(/^<|>$/g, '');
      if (!target || EXTERNAL_TARGET.test(target)) continue;

      target = decodeURIComponent(target.split('#')[0].split('?')[0]);
      if (!target) continue;

      relativeLinkCount += 1;
      const resolvedTarget = isAbsolute(target) ? target : resolve(dirname(file), target);
      if (!existsSync(resolvedTarget)) {
        issues.push(`${file}: 깨진 상대 링크 -> ${match[1]}`);
      }
    }
  }

  return { fileCount: files.length, relativeLinkCount, issues };
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMain()) {
  const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const result = verifyMarkdownFiles(collectMarkdownFiles(repositoryRoot));

  if (result.issues.length > 0) {
    console.error(result.issues.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(
      `문서 검증 통과: ${result.fileCount}개 파일, 상대 링크 ${result.relativeLinkCount}개`,
    );
  }
}
