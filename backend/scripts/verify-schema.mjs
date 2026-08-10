import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const COMMON_FIELDS = new Map([
  ['created_at', { family: 'DateTime', nullable: false, enumValues: null }],
  ['updated_at', { family: 'DateTime', nullable: false, enumValues: null }],
  ['deleted_at', { family: 'DateTime', nullable: true, enumValues: null }],
]);

const DOCUMENT_TYPE_FAMILIES = [
  ['DATETIME', 'DateTime'],
  ['BIGINT', 'BigInt'],
  ['INTEGER', 'Int'],
  ['INT', 'Int'],
  ['BOOLEAN', 'Boolean'],
  ['VARCHAR', 'String'],
  ['CHAR', 'String'],
  ['TEXT', 'String'],
  ['JSON', 'Json'],
  ['DECIMAL', 'Decimal'],
  ['DATE', 'DateTime'],
];

const PRISMA_SCALARS = new Set([
  'String',
  'Boolean',
  'Int',
  'BigInt',
  'Float',
  'Decimal',
  'DateTime',
  'Json',
  'Bytes',
]);

function parseDocumentField(description) {
  const enumMatch = description.match(/ENUM\(([^)]+)\)/);
  if (enumMatch) {
    return {
      family: 'Enum',
      nullable: description.includes('?'),
      enumValues: enumMatch[1].split(',').map((value) => value.trim()),
    };
  }

  const family = DOCUMENT_TYPE_FAMILIES.find(([token]) =>
    new RegExp(`\\b${token}(?:\\b|\\()`).test(description),
  );
  if (!family) return null;

  return {
    family: family[1],
    nullable: description.includes('?'),
    enumValues: null,
  };
}

function parseFieldLines(lines) {
  const fields = new Map();

  for (const line of lines) {
    const match = line.trim().match(/^-?\s*([a-z][a-z0-9_]*)\s+(.+)$/);
    if (!match) continue;
    const descriptor = parseDocumentField(match[2]);
    if (descriptor) fields.set(match[1], descriptor);
  }

  return fields;
}

function addCommonFields(fields) {
  for (const [name, descriptor] of COMMON_FIELDS) {
    if (!fields.has(name)) fields.set(name, descriptor);
  }
  return fields;
}

function parseModelBlock(block, fallbackNames) {
  const lines = block.split(/\r?\n/).map((line) => line.trimEnd());
  const markers = lines
    .map((line, index) => ({ line: line.trim(), index }))
    .filter(({ line }) => /^[A-Z][A-Za-z0-9]+$/.test(line));

  if (markers.length > 0) {
    return markers.map((marker, markerIndex) => {
      const end = markers[markerIndex + 1]?.index ?? lines.length;
      return [marker.line, addCommonFields(parseFieldLines(lines.slice(marker.index + 1, end)))];
    });
  }

  if (fallbackNames.length !== 1) {
    throw new Error(`여러 모델 섹션에 모델 구분자가 없습니다: ${fallbackNames.join(', ')}`);
  }

  return [[fallbackNames[0], addCommonFields(parseFieldLines(lines))]];
}

export function parseDataModelDocument(markdown) {
  const models = new Map();
  const headings = [...markdown.matchAll(/^###\s+\d+(?:\.\d+)*\s+(.+)$/gm)];

  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    const start = heading.index + heading[0].length;
    const nextHeading = markdown.slice(start).match(/^#{2,3}\s+/m);
    const end = nextHeading ? start + nextHeading.index : markdown.length;
    const section = markdown.slice(start, end);
    const blockMatch = section.match(/```text\s*\n([\s\S]*?)```/);
    if (!blockMatch) continue;

    const names = heading[1].split('·').map((name) => name.trim());
    for (const [name, fields] of parseModelBlock(blockMatch[1], names)) {
      if (models.has(name)) throw new Error(`데이터모델 문서에 모델이 중복됩니다: ${name}`);
      if (fields.size === COMMON_FIELDS.size) {
        throw new Error(`데이터모델 문서에서 업무 필드를 찾지 못했습니다: ${name}`);
      }
      models.set(name, fields);
    }
  }

  const outboxSection = markdown.match(/## 9\. Outbox[\s\S]*?```text\s*\n([\s\S]*?)```/);
  if (outboxSection) {
    for (const [name, fields] of parseModelBlock(outboxSection[1], ['OutboxEvent'])) {
      if (!models.has(name)) models.set(name, fields);
    }
  }

  if (models.size === 0) throw new Error('데이터모델 문서에서 모델을 찾지 못했습니다.');
  return models;
}

function stripPrismaComments(schema) {
  return schema.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

export function parsePrismaSchema(schema) {
  const source = stripPrismaComments(schema);
  const enums = new Map();
  const models = new Map();

  for (const match of source.matchAll(/^enum\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const values = match[2]
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/)[0])
      .filter((value) => /^[A-Z][A-Z0-9_]*$/.test(value));
    enums.set(match[1], values);
  }

  for (const match of source.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const fields = new Map();
    for (const rawLine of match[2].split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('@@')) continue;
      const fieldMatch = line.match(/^(\w+)\s+([^\s]+)(.*)$/);
      if (!fieldMatch) continue;

      const typeToken = fieldMatch[2];
      fields.set(fieldMatch[1], {
        type: typeToken.replace(/[?\[\]]/g, ''),
        nullable: typeToken.endsWith('?'),
        list: typeToken.includes('[]'),
        attributes: fieldMatch[3],
      });
    }
    models.set(match[1], fields);
  }

  return { models, enums };
}

function actualFieldFamily(field, enumNames) {
  if (enumNames.has(field.type)) return 'Enum';
  if (PRISMA_SCALARS.has(field.type)) return field.type;
  if (field.type.startsWith('Unsupported(')) return 'Unsupported';
  return null;
}

export function verifySchemaContract(markdown, schema) {
  const expectedModels = parseDataModelDocument(markdown);
  const actual = parsePrismaSchema(schema);
  const issues = [];

  for (const modelName of expectedModels.keys()) {
    if (!actual.models.has(modelName)) issues.push(`누락 모델: ${modelName}`);
  }
  for (const modelName of actual.models.keys()) {
    if (!expectedModels.has(modelName)) issues.push(`문서에 없는 모델: ${modelName}`);
  }

  for (const [modelName, expectedFields] of expectedModels) {
    const actualFields = actual.models.get(modelName);
    if (!actualFields) continue;

    const physicalFields = new Map(
      [...actualFields].filter(([, field]) => actualFieldFamily(field, actual.enums) !== null),
    );

    for (const [fieldName, expectedField] of expectedFields) {
      const actualField = physicalFields.get(fieldName);
      if (!actualField) {
        issues.push(`누락 필드: ${modelName}.${fieldName}`);
        continue;
      }

      const family = actualFieldFamily(actualField, actual.enums);
      if (family !== expectedField.family) {
        issues.push(
          `타입 불일치: ${modelName}.${fieldName} 문서=${expectedField.family} Prisma=${family}`,
        );
      }
      if (actualField.nullable !== expectedField.nullable) {
        issues.push(
          `nullable 불일치: ${modelName}.${fieldName} 문서=${expectedField.nullable} Prisma=${actualField.nullable}`,
        );
      }
      if (expectedField.enumValues) {
        const actualValues = actual.enums.get(actualField.type) ?? [];
        if (actualValues.join(',') !== expectedField.enumValues.join(',')) {
          issues.push(
            `enum 불일치: ${modelName}.${fieldName} 문서=${expectedField.enumValues.join(',')} Prisma=${actualValues.join(',')}`,
          );
        }
      }
    }

    for (const fieldName of physicalFields.keys()) {
      if (!expectedFields.has(fieldName)) issues.push(`문서에 없는 필드: ${modelName}.${fieldName}`);
    }

    const idField = actualFields.get('id');
    if (idField && (idField.type !== 'BigInt' || !idField.attributes.includes('@id'))) {
      issues.push(`PK 불일치: ${modelName}.id는 BigInt @id여야 합니다.`);
    }
  }

  return { expectedModels, actual, issues };
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMain()) {
  const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const documentPath = resolve(backendRoot, '..', 'docs', '현암교회-데이터모델.md');
  const markdown = readFileSync(documentPath, 'utf8');

  try {
    const expectedModels = parseDataModelDocument(markdown);
    const fieldCount = [...expectedModels.values()].reduce((sum, fields) => sum + fields.size, 0);

    if (process.argv.includes('--docs-only')) {
      console.log(`데이터모델 계약 파싱 통과: 모델 ${expectedModels.size}개, 필드 ${fieldCount}개`);
    } else {
      const schemaPath = resolve(backendRoot, 'prisma', 'schema.prisma');
      const result = verifySchemaContract(markdown, readFileSync(schemaPath, 'utf8'));
      if (result.issues.length > 0) {
        console.error(result.issues.join('\n'));
        process.exitCode = 1;
      } else {
        console.log(`schema 계약 검증 통과: 모델 ${expectedModels.size}개, 필드 ${fieldCount}개`);
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
