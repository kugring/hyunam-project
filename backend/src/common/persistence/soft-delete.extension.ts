import { Prisma } from '@prisma/client';

import { activeUniqueWhere, activeWhere } from './soft-delete.query';

const UNIQUE_READ_OPERATIONS = new Set(['findUnique', 'findUniqueOrThrow']);

const ACTIVE_READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

export function isActiveReadOperation(operation: string): boolean {
  return ACTIVE_READ_OPERATIONS.has(operation);
}

export function applyActiveReadFilter<TArgs extends object>(operation: string, args: TArgs): TArgs {
  if (!isActiveReadOperation(operation)) {
    return args;
  }

  const argsWithWhere = args as TArgs & { where?: object };

  if (UNIQUE_READ_OPERATIONS.has(operation) && argsWithWhere.where !== undefined) {
    return {
      ...args,
      where: activeUniqueWhere(argsWithWhere.where),
    };
  }

  return {
    ...args,
    where: activeWhere(argsWithWhere.where),
  };
}

export const activeRecordsExtension = Prisma.defineExtension({
  name: 'active-records',
  query: {
    $allModels: {
      async $allOperations({ operation, args, query }) {
        return query(applyActiveReadFilter(operation, args));
      },
    },
  },
});
