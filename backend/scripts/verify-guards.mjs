import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROUTE_DECORATORS = new Map([
  ['Get', 'GET'],
  ['Post', 'POST'],
  ['Patch', 'PATCH'],
  ['Put', 'PUT'],
  ['Delete', 'DELETE'],
]);

function cleanCell(value) {
  return value.trim().replace(/^`|`$/g, '');
}

function normalizeArgument(value) {
  return value.trim().replace(/^[`'\"]|[`'\"]$/g, '').replace(/\s+/g, '');
}

function normalizePath(...segments) {
  const path = segments
    .filter(Boolean)
    .map((segment) => String(segment).replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');
  return `/${path}`.replace(/\/{2,}/g, '/');
}

export function parseGuardSpecification(markdown) {
  const guardSection = markdown.match(/## 12\. Guard 요약([\s\S]*?)(?=\n---|\n## |$)/);
  if (!guardSection) throw new Error('기술스펙 §12 Guard 요약을 찾지 못했습니다.');

  const guards = new Set();
  for (const line of guardSection[1].split(/\r?\n/)) {
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    const name = cells[0]?.match(/`([A-Z][A-Za-z0-9]*Guard)`/)?.[1];
    if (name) guards.add(name);
  }

  const routes = [];
  for (const line of markdown.split(/\r?\n/)) {
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length !== 4 || !/^(GET|POST|PATCH|PUT|DELETE)$/.test(cells[0])) continue;

    const path = cleanCell(cells[1]);
    const requirements = [];
    for (const match of cells[3].matchAll(/([A-Z][A-Za-z0-9]*Guard)(?:\(([^)]*)\))?/g)) {
      requirements.push({
        name: match[1],
        args: match[2] ? match[2].split(',').map(normalizeArgument) : [],
      });
    }
    if (requirements.length > 0) routes.push({ method: cells[0], path, requirements });
  }

  if (guards.size === 0) throw new Error('기술스펙 §12에서 Guard를 찾지 못했습니다.');
  return { guards, routes };
}

function getDecorators(node) {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
}

function expressionName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  if (ts.isCallExpression(expression)) return expressionName(expression.expression);
  return expression.getText();
}

function decoratorInfo(decorator, sourceFile) {
  const expression = decorator.expression;
  if (!ts.isCallExpression(expression)) {
    return { name: expressionName(expression), args: [] };
  }

  return {
    name: expressionName(expression.expression),
    args: expression.arguments.map((argument) => {
      if (ts.isStringLiteralLike(argument)) return argument.text;
      return normalizeArgument(argument.getText(sourceFile));
    }),
  };
}

function decoratorsByName(node, sourceFile) {
  const result = new Map();
  for (const decorator of getDecorators(node)) {
    const info = decoratorInfo(decorator, sourceFile);
    const existing = result.get(info.name) ?? [];
    existing.push(info.args);
    result.set(info.name, existing);
  }
  return result;
}

function guardsFromDecoratorMap(decorators) {
  const guardNames = new Set();
  for (const args of decorators.get('UseGuards') ?? []) {
    for (const argument of args) {
      const name = argument.match(/([A-Z][A-Za-z0-9]*Guard)/)?.[1];
      if (name) guardNames.add(name);
    }
  }
  return guardNames;
}

export function parseTypeScriptGuardContracts(sourceFiles) {
  const guardClasses = new Set();
  const routes = [];

  for (const source of sourceFiles) {
    const sourceFile = ts.createSourceFile(
      source.path,
      source.text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );

    for (const statement of sourceFile.statements) {
      if (!ts.isClassDeclaration(statement) || !statement.name) continue;
      const className = statement.name.text;
      if (className.endsWith('Guard')) guardClasses.add(className);

      const classDecorators = decoratorsByName(statement, sourceFile);
      if (!classDecorators.has('Controller')) continue;

      const controllerBase = classDecorators.get('Controller')[0]?.[0] ?? '';
      const classGuards = guardsFromDecoratorMap(classDecorators);

      for (const member of statement.members) {
        if (!ts.isMethodDeclaration(member)) continue;
        const methodDecorators = decoratorsByName(member, sourceFile);
        const routeDecorator = [...ROUTE_DECORATORS].find(([name]) => methodDecorators.has(name));
        if (!routeDecorator) continue;

        const [decoratorName, httpMethod] = routeDecorator;
        const methodPath = methodDecorators.get(decoratorName)[0]?.[0] ?? '';
        const guardNames = new Set([
          ...classGuards,
          ...guardsFromDecoratorMap(methodDecorators),
        ]);
        const organizationScope =
          methodDecorators.get('RequireOrganizationScope')?.[0]?.map(normalizeArgument) ?? [];

        routes.push({
          method: httpMethod,
          path: normalizePath(controllerBase, methodPath),
          guardNames,
          organizationScope,
          file: source.path,
        });
      }
    }
  }

  return { guardClasses, routes };
}

export function verifyGuardContract(markdown, sourceFiles) {
  const specification = parseGuardSpecification(markdown);
  const implementation = parseTypeScriptGuardContracts(sourceFiles);
  const issues = [];

  for (const guardName of specification.guards) {
    if (!implementation.guardClasses.has(guardName)) issues.push(`누락 Guard 클래스: ${guardName}`);
  }
  for (const guardName of implementation.guardClasses) {
    if (!specification.guards.has(guardName)) issues.push(`문서에 없는 Guard 클래스: ${guardName}`);
  }

  for (const expectedRoute of specification.routes) {
    const actualRoute = implementation.routes.find(
      (route) => route.method === expectedRoute.method && route.path === expectedRoute.path,
    );
    if (!actualRoute) {
      issues.push(`누락 Guard 라우트: ${expectedRoute.method} ${expectedRoute.path}`);
      continue;
    }

    for (const requirement of expectedRoute.requirements) {
      if (!actualRoute.guardNames.has(requirement.name)) {
        issues.push(
          `Guard 불일치: ${expectedRoute.method} ${expectedRoute.path}에 ${requirement.name} 필요`,
        );
      }
      if (
        requirement.name === 'OrganizationScopeGuard' &&
        requirement.args.join(',') !== actualRoute.organizationScope.join(',')
      ) {
        issues.push(
          `scope 불일치: ${expectedRoute.method} ${expectedRoute.path} 문서=${requirement.args.join(',')} 코드=${actualRoute.organizationScope.join(',')}`,
        );
      }
    }
  }

  return { specification, implementation, issues };
}

function collectTypeScriptFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) return collectTypeScriptFiles(target);
    return entry.isFile() && extname(entry.name) === '.ts'
      ? [{ path: target, text: readFileSync(target, 'utf8') }]
      : [];
  });
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMain()) {
  const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const documentPath = resolve(backendRoot, '..', 'docs', '현암교회-기술스펙.md');
  const markdown = readFileSync(documentPath, 'utf8');

  try {
    const specification = parseGuardSpecification(markdown);
    if (process.argv.includes('--docs-only')) {
      console.log(
        `Guard 계약 파싱 통과: Guard ${specification.guards.size}개, 명시 라우트 ${specification.routes.length}개`,
      );
    } else {
      const sourceFiles = collectTypeScriptFiles(resolve(backendRoot, 'src')).map((source) => ({
        ...source,
        path: relative(backendRoot, source.path).replaceAll('\\', '/'),
      }));
      const result = verifyGuardContract(markdown, sourceFiles);
      if (result.issues.length > 0) {
        console.error(result.issues.join('\n'));
        process.exitCode = 1;
      } else {
        console.log('Guard 계약 검증 통과');
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
