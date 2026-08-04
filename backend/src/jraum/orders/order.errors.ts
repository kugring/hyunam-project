export class OrderError extends Error {}

export class OrderInputError extends OrderError {}

export class OrderNotFoundError extends OrderError {}

export class OrderUnavailableError extends OrderError {}

export class OrderConflictError extends OrderError {}

export class OrderConcurrencyError extends OrderConflictError {}

export class OrderPermissionError extends OrderError {}

export class OrderStateConflictError extends OrderConflictError {}
