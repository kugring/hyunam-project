export class LedgerError extends Error {}

export class LedgerInputError extends LedgerError {}

export class LedgerNotFoundError extends LedgerError {}

export class LedgerUnavailableError extends LedgerError {}

export class LedgerConflictError extends LedgerError {}

export class LedgerConcurrencyError extends LedgerConflictError {}

export class InsufficientWalletBalanceError extends LedgerConflictError {}

export class LedgerAlreadyReversedError extends LedgerConflictError {}
