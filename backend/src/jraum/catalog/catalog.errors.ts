export class CatalogError extends Error {}

export class CatalogInputError extends CatalogError {}

export class CatalogNotFoundError extends CatalogError {}

export class CatalogConflictError extends CatalogError {}

export class CatalogPermissionError extends CatalogError {}

export class PromotionConfigurationError extends CatalogError {}

export class PricingUnavailableError extends CatalogError {}
