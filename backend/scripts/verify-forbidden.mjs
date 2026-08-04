import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);

export const FORBIDDEN_PATTERNS = [
  ['is_active', /\bis_active\b/],
  ['is_available', /\bis_available\b/],
  ['is_sold_out', /\bis_sold_out\b/],
  ['is_clergy', /\bis_clergy\b/],
  ['is_media_staff', /\bis_media_staff\b/],
  ['APPROVED', /\bAPPROVED\b/],
  ['PENDING', /\bPENDING\b/],
  ['User.point', /\bUser\s*\.\s*point\b/],
  ['User.pin_hash', /\bUser\s*\.\s*pin_hash\b/],
  ['User.role', /\bUser\s*\.\s*role\b/],
  ['User.position', /\bUser\s*\.\s*position\b/],
];

function collectSourceFiles(target) {
  if (!existsSync(target)) return [];

  return readdirSync(target, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(target, entry.name);
    if (entry.isDirectory()) return collectSourceFiles(entryPath);
    return entry.isFile() && SOURCE_EXTENSIONS.has(extname(entry.name)) ? [entryPath] : [];
  });
}

export function findForbiddenIdentifiers(roots, repositoryRoot = process.cwd()) {
  const findings = [];

  for (const file of roots.flatMap(collectSourceFiles)) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const [identifier, pattern] of FORBIDDEN_PATTERNS) {
        if (pattern.test(line)) {
          findings.push({
            file: relative(repositoryRoot, file).replaceAll('\\', '/'),
            line: index + 1,
            identifier,
          });
        }
      }
    });
  }

  return findings;
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMain()) {
  const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const repositoryRoot = resolve(backendRoot, '..');
  const roots = [
    resolve(backendRoot, 'src'),
    resolve(backendRoot, 'test'),
    resolve(repositoryRoot, 'frontend', 'src'),
    resolve(repositoryRoot, 'frontend', 'scripts'),
  ];
  const findings = findForbiddenIdentifiers(roots, repositoryRoot);

  if (findings.length > 0) {
    for (const finding of findings) {
      console.error(`${finding.file}:${finding.line} 금지 식별자 ${finding.identifier}`);
    }
    process.exitCode = 1;
  } else {
    console.log('금지 식별자 검증 통과');
  }
}
