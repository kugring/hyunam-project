function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function serializeBigInt<T>(value: T): T {
  if (typeof value === 'bigint') {
    return value.toString(10) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeBigInt(item)) as T;
  }

  if (value !== null && typeof value === 'object' && isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serializeBigInt(item)]),
    ) as T;
  }

  return value;
}
